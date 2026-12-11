import path from "node:path";
import fs from "fs-extra";
import { readUsageExample, resolveRegistryEntries } from "../registry";
import { DEFAULT_CONFIG, destinationRoot, getConfigPath, readConfig } from "../utils/paths";
import { warnPeerDependencies } from "../utils/peers";
import { rewriteExampleImports } from "../utils/rewrite";

export async function viewCommand(names: string[], opts: { usage?: boolean } = {}): Promise<void> {
  const entries = await resolveRegistryEntries(names);
  if (opts.usage) {
    const cwd = process.cwd();
    const initialized = await fs.pathExists(getConfigPath(cwd));
    const config = initialized ? await readConfig(cwd) : DEFAULT_CONFIG;
    const byName = new Map(entries.map((entry) => [entry.name, entry]));
    const sections: string[] = [];
    for (const name of new Set(names)) {
      const entry = byName.get(name)!;
      const example = rewriteExampleImports(await readUsageExample(entry), config.aliases);
      const lines = [name, "```tsx", example.trimEnd(), "```"];
      if (initialized) {
        const root = destinationRoot(config, entry.type, cwd);
        const source = entry.files.length === 1 ? path.join(root, entry.files[0].to) : root;
        if (await fs.pathExists(source)) lines.push(`Local source: ${path.relative(cwd, source)}`);
      }
      sections.push(lines.join("\n"));
    }
    console.log(sections.join("\n\n"));
    await warnPeerDependencies(entries, cwd, "usage");
    return;
  }

  const details = entries.map((entry) => {
    const lines = [`${entry.name} (${entry.type})`];
    if (entry.description) lines.push(entry.description);
    if (entry.registryDependencies?.length) {
      lines.push(`Requires registry entries: ${entry.registryDependencies.join(", ")}`);
    }
    for (const [name, range] of Object.entries(entry.peerDependencies ?? {})) {
      lines.push(`Peer dependency: ${name}@${range}`);
    }
    lines.push(`Files in the configured ${entry.type} directory:`);
    for (const file of entry.files) lines.push(`  ${file.to}`);
    return lines.join("\n");
  });

  console.log(details.join("\n\n"));
}
