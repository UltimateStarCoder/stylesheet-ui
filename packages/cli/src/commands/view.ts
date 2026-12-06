import { resolveRegistryEntries } from "../registry";

export async function viewCommand(names: string[], opts: { json?: boolean }): Promise<void> {
  const entries = await resolveRegistryEntries(names);
  if (opts.json) {
    console.log(JSON.stringify(entries, null, 2));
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
