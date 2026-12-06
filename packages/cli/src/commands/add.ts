import path from "node:path";
import fs from "fs-extra";
import semver from "semver";
import { logger } from "../utils/logger";
import { copyFileSafely, type CopyResult } from "../utils/fs";
import { destinationRoot, readConfig } from "../utils/paths";
import { rewriteImports, shouldRewrite } from "../utils/rewrite";
import { getRegistryFilesRoot, resolveInstallPlan } from "../registry";
import type { RegistryEntry, StylesheetUiConfig } from "../registry/schema";

export type AddOptions = {
  yes?: boolean;
  force?: boolean;
  verbose?: boolean;
  dryRun?: boolean;
  diff?: boolean;
};

export async function addCommand(
  components: string[],
  opts: AddOptions = {},
): Promise<void> {
  // commander's required variadic `<components...>` guarantees ≥1 name, so no
  // empty-input guard is needed here.
  const cwd = process.cwd();
  const config = await readConfig(cwd);

  const plan = await resolveInstallPlan(components, config.preset);
  const requested = new Set(components);

  if (!opts.dryRun && !opts.diff) {
    await warnPeerDependencies(plan, cwd);
  }

  if (opts.diff) {
    logger.step(`Diffing ${components.join(", ")} against registry source...`);
  } else if (opts.dryRun) {
    logger.step(`Dry-run for ${components.join(", ")} (no files will be written):`);
  }

  await applyRegistryEntries(plan, config, cwd, {
    requested,
    yes: opts.yes,
    force: opts.force,
    verbose: opts.verbose,
    dryRun: opts.dryRun,
    diff: opts.diff,
  });

  if (opts.diff) {
    logger.dim("Diff complete. Re-run without --diff to write files.");
  } else if (opts.dryRun) {
    logger.dim("Dry run complete. Re-run without --dry-run to write files.");
  } else {
    logger.success("Done.");
  }
}

export type ApplyOptions = {
  /** Names the user typed on the CLI; everything else is a transitive dep. */
  requested?: Set<string>;
  /** Skip prompts and keep files that differ from the bundled source. */
  yes?: boolean;
  /** Overwrite even files with local edits. */
  force?: boolean;
  skipIfExists?: boolean;
  /**
   * Default `false` rolls transitive-dep file results into a single summary
   * line. `true` emits per-file logs.
   */
  verbose?: boolean;
  dryRun?: boolean;
  diff?: boolean;
};

export async function applyRegistryEntries(
  entries: RegistryEntry[],
  config: StylesheetUiConfig,
  cwd: string,
  options: ApplyOptions,
): Promise<void> {
  const filesRoot = getRegistryFilesRoot();
  let depSkipCount = 0;
  let depAddCount = 0;

  for (const entry of entries) {
    const isRequested = options.requested ? options.requested.has(entry.name) : true;

    // Transitive deps that already exist always keep their on-disk version;
    // only entries the user explicitly named are eligible for overwrite.
    let fileOpts: { yes?: boolean; force?: boolean; skipIfExists?: boolean };
    if (options.skipIfExists || (options.requested && !isRequested)) {
      fileOpts = { skipIfExists: true };
    } else {
      fileOpts = { yes: options.yes, force: options.force };
    }

    const destRoot = destinationRoot(config, entry.type, cwd);
    for (const file of entry.files) {
      const from = path.join(filesRoot, file.from);
      const to = path.join(destRoot, file.to);
      const transform = shouldRewrite(file.to)
        ? (content: string) => rewriteImports(content, config.aliases)
        : undefined;

      const isTransitiveDep = options.requested ? !isRequested : false;
      const silent = isTransitiveDep && !options.verbose;

      const result = await copyFileSafely(from, to, {
        ...fileOpts,
        transform,
        silent,
        dryRun: options.dryRun,
        diff: options.diff,
      });

      if (isTransitiveDep) {
        if (isSkipResult(result)) depSkipCount++;
        else if (isAddResult(result)) depAddCount++;
      }
    }
  }

  // The diff output already shows every changed line, so the rollup is noise.
  if (!options.verbose && !options.diff) {
    if (depAddCount > 0) {
      const verb = options.dryRun ? "would install" : "installed";
      logger.dim(`  ${depAddCount} dependency file${plural(depAddCount)} ${verb}`);
    }
    if (depSkipCount > 0) {
      const verb = options.dryRun ? "would skip" : "already present";
      logger.dim(`  ${depSkipCount} dependency file${plural(depSkipCount)} ${verb}`);
    }
  }
}

function isSkipResult(r: CopyResult): boolean {
  return r === "skipped" || r === "would-skip";
}

function isAddResult(r: CopyResult): boolean {
  return r === "added" || r === "would-add" || r === "overwritten" || r === "would-overwrite";
}

function plural(n: number): string {
  return n === 1 ? "" : "s";
}

// Check declared ranges when both are semver; consumers can also use local
// packages, workspace protocols, and other non-semver dependency specifiers.
export async function warnPeerDependencies(plan: RegistryEntry[], cwd: string): Promise<void> {
  const pkgPath = path.join(cwd, "package.json");
  if (!(await fs.pathExists(pkgPath))) return;

  let pkg: Record<string, unknown>;
  try {
    pkg = await fs.readJson(pkgPath);
  } catch {
    return;
  }

  const installed: Record<string, string> = {
    ...((pkg.dependencies as Record<string, string>) ?? {}),
    ...((pkg.devDependencies as Record<string, string>) ?? {}),
    ...((pkg.peerDependencies as Record<string, string>) ?? {}),
  };

  const required = new Map<string, { range: string; neededBy: string[] }>();
  for (const entry of plan) {
    const peers = entry.peerDependencies;
    if (!peers) continue;
    for (const [name, range] of Object.entries(peers)) {
      const declared = installed[name];
      if (declared && (!semver.validRange(declared) || semver.intersects(declared, range))) continue;
      const slot = required.get(name);
      if (slot) slot.neededBy.push(entry.name);
      else required.set(name, { range, neededBy: [entry.name] });
    }
  }

  if (required.size === 0) return;

  logger.warn("Peer dependencies to install or update:");
  for (const [name, { range, neededBy }] of required) {
    const declared = installed[name] ? `, project declares ${installed[name]}` : "";
    logger.dim(`  ${name}@${range}  (needed by ${neededBy.join(", ")}${declared})`);
  }

  const command = installCommand(Array.from(required.keys()), installed, cwd);
  logger.info("");
  logger.info("  Install with:");
  logger.info("    " + command);
  logger.info("");
}

// Picks the right install command for the consumer's project. Expo projects
// need `npx expo install` so versions stay pinned to the SDK; otherwise we
// honor the lockfile (pnpm/yarn/npm/bun) so the user's existing flow keeps
// working.
function installCommand(
  packages: string[],
  installed: Record<string, string>,
  cwd: string,
): string {
  const args = packages.join(" ");
  if (installed["expo"]) return `npx expo install ${args}`;

  if (fs.pathExistsSync(path.join(cwd, "pnpm-lock.yaml"))) return `pnpm add ${args}`;
  if (fs.pathExistsSync(path.join(cwd, "yarn.lock"))) return `yarn add ${args}`;
  if (fs.pathExistsSync(path.join(cwd, "bun.lockb"))) return `bun add ${args}`;
  return `npm install ${args}`;
}
