import { createHash } from "node:crypto";
import { isUtf8 } from "node:buffer";
import path from "node:path";
import fs from "fs-extra";
import pc from "picocolors";
import writeFileAtomic from "write-file-atomic";
import { logger } from "./logger";
import { unifiedDiff } from "./diff";
import { shouldRewrite } from "./rewrite";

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

function sha256(bytes: Buffer | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

type TextLines = { lf: string; ending: "\n" | "\r\n" };

// Only infer a checkout convention from uniform UTF-8 text. Lone CR and
// mixed line endings can be intentional, so keep their bytewise behavior.
function textLines(bytes: Buffer): TextLines | undefined {
  if (!bytes.includes(10) || bytes.includes(0) || !isUtf8(bytes)) return;
  const text = bytes.toString("utf8");
  if (!text.includes("\r")) return { lf: text, ending: "\n" };
  if (/\r(?!\n)|(?<!\r)\n/.test(text)) return;
  return { lf: text.replaceAll("\r\n", "\n"), ending: "\r\n" };
}

function withEnding(lf: string, ending: TextLines["ending"]): string {
  return ending === "\n" ? lf : lf.replaceAll("\n", "\r\n");
}

function matchesRecordedBytes(bytes: Buffer, hash: string, lines?: TextLines): boolean {
  if (sha256(bytes) === hash) return true;
  // Lockfiles record the installed bytes. Git may have checked out that
  // exact version with the other line ending since the baseline was saved.
  return !!lines && sha256(withEnding(lines.lf, lines.ending === "\n" ? "\r\n" : "\n")) === hash;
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
  const registry = options.transform ? Buffer.from(options.transform(source.toString("utf8"))) : source;
  const textFile = shouldRewrite(to) || /\.(?:txt|mdx?|json|css)$/i.test(to);
  const existingLines = current && textFile ? textLines(current) : undefined;
  const registryLines = existingLines && textLines(registry);
  const proposed = existingLines && registryLines && existingLines.ending !== registryLines.ending
    ? Buffer.from(withEnding(registryLines.lf, existingLines.ending))
    : registry;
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
      const diff = existingLines && registryLines
        ? unifiedDiff(existingLines.lf, registryLines.lf)
        : unifiedDiff(current.toString("utf8"), proposed.toString("utf8"));
      console.log(diff);
    }
    return "diffed";
  }

  const matchesBaseline = current && options.baselineHash &&
    matchesRecordedBytes(current, options.baselineHash, existingLines);
  if (current && (identical || options.skipIfExists)) {
    if (identical && !options.dryRun && !matchesBaseline) options.recordBaseline?.(sha256(proposed));
    if (!options.silent) {
      if (options.dryRun) logger.dim(`would skip: ${to}`);
      else logger.skipped(to);
    }
    return options.dryRun ? "would-skip" : "skipped";
  }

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
    const { default: prompts } = await import("prompts");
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
