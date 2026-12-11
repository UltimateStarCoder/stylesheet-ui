import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { THEME_PRESETS, type RegistryEntry, type ThemePreset } from "./registry/schema";
import { logger } from "./utils/logger";

const REGISTRY_ROOT = path.resolve(__dirname, "..", "registry");
const FILES_ROOT = path.join(REGISTRY_ROOT, "files");

export function getRegistryFilesRoot(): string {
  return FILES_ROOT;
}

export function readUsageExample(entry: RegistryEntry): Promise<string> {
  return fs.readFile(path.resolve(REGISTRY_ROOT, "..", "examples", `${entry.name}.tsx`), "utf8");
}

export function parsePreset(value: string): ThemePreset {
  const preset = THEME_PRESETS.find((name) => name === value);
  if (!preset) {
    throw new Error(`Unknown theme preset "${value}". Available: ${THEME_PRESETS.join(", ")}.`);
  }
  return preset;
}

function presetSource(preset: ThemePreset): string {
  return `theme/presets/${preset}.ts`;
}

// Older configs recorded the chosen palette only in the installed colors file.
export async function detectLegacyPreset(themeDir: string): Promise<ThemePreset | undefined> {
  const colorsPath = path.join(themeDir, "colors.ts");
  if (!existsSync(colorsPath)) return "mono";
  const colors = (await fs.readFile(colorsPath, "utf8")).replace(/\r\n/g, "\n");
  for (const preset of THEME_PRESETS) {
    const source = await fs.readFile(path.join(FILES_ROOT, presetSource(preset)), "utf8");
    if (colors === source.replace(/\r\n/g, "\n")) return preset;
  }
  return undefined;
}

async function readManifest(file: string): Promise<RegistryEntry> {
  const json = await fs.readFile(file, "utf8");
  return JSON.parse(json.replace(/^\uFEFF/, ""));
}

export async function loadRegistryEntry(name: string): Promise<RegistryEntry> {
  const manifestPath = path.join(REGISTRY_ROOT, `${name}.json`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || !existsSync(manifestPath)) {
    throw new Error(
      `Unknown registry entry: "${name}". Run \`stylesheet-ui list\` to see available names.`,
    );
  }
  const entry = await readManifest(manifestPath);
  if (entry.name !== name) {
    throw new Error(
      `Registry manifest at ${manifestPath} has name "${entry.name}", expected "${name}".`,
    );
  }
  return entry;
}

// Lists every registry manifest in the bundle.
export async function listAllEntries(): Promise<RegistryEntry[]> {
  const entries: RegistryEntry[] = [];
  const files = await fs.readdir(REGISTRY_ROOT);
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const full = path.join(REGISTRY_ROOT, file);
    const stat = await fs.stat(full);
    if (!stat.isFile()) continue;
    const entry = await readManifest(full);
    entries.push(entry);
  }
  return entries;
}

// Topologically resolve a set of registry names + their transitive
// dependencies. Returns the install order (deps first, requested entries last).
export async function resolveRegistryEntries(requested: string[]): Promise<RegistryEntry[]> {
  const visited = new Map<string, RegistryEntry>();
  const order: RegistryEntry[] = [];

  async function visit(name: string, stack: string[]) {
    if (visited.has(name)) return;
    if (stack.includes(name)) {
      throw new Error(
        `Cycle detected in registry dependencies: ${[...stack, name].join(" -> ")}`,
      );
    }
    const entry = await loadRegistryEntry(name);
    for (const dep of entry.registryDependencies ?? []) {
      await visit(dep, [...stack, name]);
    }
    visited.set(name, entry);
    order.push(entry);
  }

  for (const name of requested) {
    await visit(name, []);
  }
  return order;
}

export async function resolveInstallPlan(
  requested: string[],
  preset: ThemePreset | undefined,
): Promise<RegistryEntry[]> {
  const entries = await resolveRegistryEntries(requested);
  const theme = entries.find((entry) => entry.type === "theme");
  if (!theme) return entries;

  if (preset) {
    const colors = theme.files.find((file) => file.to === "colors.ts");
    if (colors) colors.from = presetSource(preset);
  } else {
    theme.files = theme.files.filter((file) => file.to !== "colors.ts");
    logger.warn("Keeping the existing colors.ts. Run `stylesheet-ui init --preset <name>` to choose a preset for future updates.");
  }
  return entries;
}
