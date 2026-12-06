import { createHash } from "node:crypto";
import path from "node:path";
import fs from "fs-extra";
import prompts from "prompts";
import pc from "picocolors";
import writeFileAtomic from "write-file-atomic";
import { logger } from "./logger";
import { unifiedDiff } from "./diff";

export type CopyOptions = {
  skipIfExists?: boolean;
  /** Skip prompts and refresh existing files only when their recorded baseline matches. */
  yes?: boolean;
  /** Overwrite even files with local edits. */
  force?: boolean;
  transform?: (content: string) => string;
  baselineHash?: string;
  recordBaseline?: (sha256: string) => void;
  /** Suppress per-file log output for the transitive-dependency summary. */
  silent?: boolean;
  dryRun?: boolean;
  diff?: boolean;
};

export type CopyResult =
  | "added"
  | "skipped"
  | "preserved"
  | "overwritten"
  | "would-add"
  | "would-overwrite"
  | "would-skip"
  | "would-preserve"
  | "diffed";

function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function readExisting(file: string): Promise<Buffer | undefined> {
  try {
    return await fs.readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

export async function copyFileSafely(from: string, to: string, options: CopyOptions = {}): Promise<CopyResult> {
  const current = await readExisting(to);
  const source = await fs.readFile(from);
  const proposed = options.transform ? Buffer.from(options.transform(source.toString("utf8"))) : source;
  const identical = current?.equals(proposed);

  if (options.diff) {
    if (!current) {
      if (!options.silent) logger.dim(`new file: ${to}`);
      return "would-add";
    }
    if (identical) {
      if (!options.silent) logger.dim(`unchanged: ${to}`);
      return "would-skip";
    }
    if (!options.silent) {
      console.log("");
      console.log(pc.bold(to));
      console.log(unifiedDiff(current.toString("utf8"), proposed.toString("utf8")));
    }
    return "diffed";
  }

  if (current && (identical || options.skipIfExists)) {
    if (identical && !options.dryRun) options.recordBaseline?.(sha256(proposed));
    if (!options.silent) {
      if (options.dryRun) logger.dim(`would skip: ${to}`);
      else logger.skipped(to);
    }
    return options.dryRun ? "would-skip" : "skipped";
  }

  const matchesBaseline = current && options.baselineHash === sha256(current);
  const preserve = current && options.yes && !options.force && !matchesBaseline;
  if (options.dryRun) {
    if (!current) {
      if (!options.silent) logger.dim(`would write: ${to}`);
      return "would-add";
    }
    if (preserve) {
      if (!options.silent) logger.dim(`would preserve (modified or untracked): ${to}`);
      return "would-preserve";
    }
    const action = options.force || options.yes ? "overwrite" : "prompt to overwrite";
    if (!options.silent) logger.dim(`would ${action}: ${to}`);
    return "would-overwrite";
  }

  if (preserve) {
    if (!options.silent) logger.warn(`preserved (modified or untracked): ${to}. Use --diff to review the changes.`);
    return "preserved";
  }

  if (current && !options.force && !options.yes) {
    const { confirm } = await prompts({
      type: "confirm",
      name: "confirm",
      message: `${to} differs from the registry. Overwrite?`,
      initial: false,
    });
    if (!confirm || !(await readExisting(to))?.equals(current)) {
      if (!options.silent) logger.skipped(to + " (kept existing file)");
      return "preserved";
    }
  }

  await fs.ensureDir(path.dirname(to));
  await writeFileAtomic(to, proposed);
  options.recordBaseline?.(sha256(proposed));
  if (!options.silent) logger.added(current ? to + " (overwritten)" : to);
  return current ? "overwritten" : "added";
}
