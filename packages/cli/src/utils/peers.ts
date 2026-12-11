import path from "node:path";
import fs from "fs-extra";
import semver from "semver";
import type { RegistryEntry } from "../registry/schema";
import { logger } from "./logger";

type ProjectManifest = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

// Most components share a single range or a stricter minimum. For other
// ranges, distribute the AND across their OR alternatives before comparing
// with the project's declaration.
function sharedRange(ranges: Set<string>): { range: string; label: string } {
  const all = [...ranges].sort();
  const strictest = all.find((candidate) => all.every((other) => semver.subset(candidate, other)));
  if (strictest) return { range: strictest, label: strictest };

  let alternatives = [""];
  for (const range of all) {
    const branches = semver.toComparators(range).map((terms) => terms.join(" "));
    alternatives = alternatives.flatMap((prefix) => branches.map((branch) => `${prefix} ${branch}`.trim()));
  }
  return { range: alternatives.join(" || "), label: all.map((range) => `(${range})`).join(" and ") };
}

// Check declared ranges when both are semver; consumers can also use local
// packages, workspace protocols, and other non-semver dependency specifiers.
export async function warnPeerDependencies(
  plan: RegistryEntry[],
  cwd: string,
  mode: "install" | "usage" = "install",
): Promise<void> {
  let pkg: ProjectManifest | undefined;
  try {
    pkg = await fs.readJson(path.join(cwd, "package.json"));
  } catch {
    if (mode === "install") return;
  }

  const installed: Record<string, string> = {
    ...pkg?.dependencies,
    ...pkg?.devDependencies,
    ...pkg?.peerDependencies,
    ...pkg?.optionalDependencies,
  };

  const requirements = new Map<string, { ranges: Set<string>; neededBy: string[] }>();
  for (const entry of plan) {
    for (const [name, range] of Object.entries(entry.peerDependencies ?? {})) {
      const slot = requirements.get(name) ?? { ranges: new Set<string>(), neededBy: [] };
      slot.ranges.add(range);
      slot.neededBy.push(entry.name);
      requirements.set(name, slot);
    }
  }

  const required = new Map<string, { range: string; neededBy: string[] }>();
  for (const [name, { ranges, neededBy }] of requirements) {
    const { range, label } = sharedRange(ranges);
    const declared = installed[name];
    if (declared && (!semver.validRange(declared) || semver.intersects(declared, range))) continue;
    required.set(name, { range: label, neededBy });
  }

  if (required.size === 0) return;

  if (mode === "usage") {
    const peers = Array.from(required, ([name, { range }]) => {
      const declared = installed[name];
      return declared ? `${name}@${range} (project declares ${declared})` : `${name}@${range}`;
    });
    logger.info(`${pkg ? "Install or update" : "Required peers"}: ${peers.join(", ")}`);
    const packages = Array.from(required.keys());
    logger.info(pkg ? installCommand(packages, installed, cwd) : `In an Expo app: npx expo install ${packages.join(" ")}`);
    return;
  }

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
  if (fs.pathExistsSync(path.join(cwd, "bun.lock")) || fs.pathExistsSync(path.join(cwd, "bun.lockb"))) {
    return `bun add ${args}`;
  }
  return `npm install ${args}`;
}
