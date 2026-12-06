import fs from "fs-extra";
import path from "node:path";
import prompts from "prompts";
import pc from "picocolors";
import { logger } from "./logger";
import { unifiedDiff } from "./diff";

export type CopyOptions = {
  skipIfExists?: boolean;
  /**
   * `--yes`: skip prompts and keep files that differ from the proposed source.
   */
  yes?: boolean;
  /** `--force`: overwrite unconditionally, including locally-modified files. */
  force?: boolean;
  transform?: (content: string) => string;
  /** Suppress per-file log output (used by the transitive-dep rollup). */
  silent?: boolean;
  /** Print intent without touching the filesystem. */
  dryRun?: boolean;
  /**
   * When the target exists, print a unified diff between current and proposed
   * content instead of writing. Implies a no-op — the diff is the output.
   */
  diff?: boolean;
};

// `preserved` / `would-preserve`: target differs from the proposed source and the user
// has not passed --force, so the existing file stays put.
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

// Copy a single registry file into the consumer's project.
//
// Overwrite policy, in order of precedence:
//   skipIfExists    never overwrites; used for transitive deps already on disk
//   --force         overwrites unconditionally
//   --yes           preserves files that differ from the proposed source
//   (no flags)      prompts interactively
export async function copyFileSafely(
  from: string,
  to: string,
  options: CopyOptions = {},
): Promise<CopyResult> {
  const exists = await fs.pathExists(to);

  const readProposed = async (): Promise<string> => {
    const raw = await fs.readFile(from, "utf8");
    return options.transform ? options.transform(raw) : raw;
  };

  // --diff mode: print the diff (or note that the file would be new) and
  // return without writing. Diff implies a "preview" — same vibe as dry-run
  // but with content awareness for files that already exist.
  if (options.diff) {
    if (!exists) {
      if (!options.silent) logger.dim(`new file: ${to}`);
      return "would-add";
    }
    const current = await fs.readFile(to, "utf8");
    const proposed = await readProposed();
    if (current === proposed) {
      if (!options.silent) logger.dim(`unchanged: ${to}`);
      return "would-skip";
    }
    if (!options.silent) {
      console.log("");
      console.log(pc.bold(to));
      console.log(unifiedDiff(current, proposed));
    }
    return "diffed";
  }

  // --dry-run mode: log the intent without writing.
  if (options.dryRun) {
    if (exists) {
      if (options.skipIfExists) {
        if (!options.silent) logger.dim(`would skip: ${to}`);
        return "would-skip";
      }
      if (options.force) {
        if (!options.silent) logger.dim(`would overwrite (forced): ${to}`);
        return "would-overwrite";
      }
      if (options.yes) {
        const differs = await differsFromProposed(to, await readProposed());
        if (differs) {
          if (!options.silent) logger.dim(`would preserve (differs from registry): ${to}`);
          return "would-preserve";
        }
        if (!options.silent) logger.dim(`would overwrite: ${to}`);
        return "would-overwrite";
      }
      if (!options.silent) logger.dim(`would prompt to overwrite: ${to}`);
      return "would-overwrite";
    }
    if (!options.silent) logger.dim(`would write: ${to}`);
    return "would-add";
  }

  await fs.ensureDir(path.dirname(to));

  if (exists) {
    if (options.skipIfExists) {
      if (!options.silent) logger.skipped(to);
      return "skipped";
    }

    if (!options.force) {
      const proposed = await readProposed();
      const differs = await differsFromProposed(to, proposed);

      if (options.yes) {
        if (differs) {
          if (!options.silent) logger.warn(`preserved (differs from registry): ${to}. Use --diff to review the changes.`);
          return "preserved";
        }
        await fs.writeFile(to, proposed, "utf8");
        if (!options.silent) logger.added(to + " (overwritten)");
        return "overwritten";
      }

      const message = differs
        ? `${to} differs from the registry. Overwrite?`
        : `${to} already exists. Overwrite?`;
      const { confirm } = await prompts({
        type: "confirm",
        name: "confirm",
        message,
        initial: false,
      });
      if (!confirm) {
        if (!options.silent) {
          if (differs) logger.skipped(to + " (kept existing file)");
          else logger.skipped(to);
        }
        return differs ? "preserved" : "skipped";
      }
      await fs.writeFile(to, proposed, "utf8");
      if (!options.silent) logger.added(to + " (overwritten)");
      return "overwritten";
    }

    await writeWithOptionalTransform(from, to, options.transform);
    if (!options.silent) logger.added(to + " (overwritten)");
    return "overwritten";
  }

  await writeWithOptionalTransform(from, to, options.transform);
  if (!options.silent) logger.added(to);
  return "added";
}

// User edits and older copies can both differ from the bundled source.
async function differsFromProposed(target: string, proposed: string): Promise<boolean> {
  const current = await fs.readFile(target, "utf8");
  return current !== proposed;
}

async function writeWithOptionalTransform(
  from: string,
  to: string,
  transform?: (content: string) => string,
): Promise<void> {
  if (transform) {
    const content = await fs.readFile(from, "utf8");
    await fs.writeFile(to, transform(content), "utf8");
    return;
  }
  await fs.copy(from, to, { overwrite: true });
}
