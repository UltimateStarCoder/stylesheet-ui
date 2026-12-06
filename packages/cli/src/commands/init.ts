import path from "node:path";
import fs from "fs-extra";
import prompts from "prompts";
import pc from "picocolors";
import { logger } from "../utils/logger";
import { DEFAULT_CONFIG, getConfigPath, readConfig, writeConfig } from "../utils/paths";
import { THEME_PRESETS, type ThemePreset } from "../registry/schema";
import { applyRegistryEntries } from "./add";
import { parsePreset, resolveInstallPlan } from "../registry";
import { readInstallState, withProjectLock } from "../utils/install-state";
import { registerProjectSkill } from "../agent-skill";

const PRESET_DESCRIPTIONS: Record<ThemePreset, string> = {
  mono:   "Black / white accent (default)",
  blue:   "Standard product blue",
  green:  "Linear-style green",
  violet: "Vibrant purple",
  rose:   "Bold rose-red",
};

export type InitOptions = { yes?: boolean; preset?: string; agentSkill?: boolean };

export async function initCommand(opts: InitOptions = {}): Promise<void> {
  const cwd = process.cwd();
  await withProjectLock(cwd, false, () => initialize(opts, cwd));
}

async function initialize(opts: InitOptions, cwd: string): Promise<void> {
  const configPath = getConfigPath(cwd);
  let config = DEFAULT_CONFIG;

  if (await fs.pathExists(configPath)) {
    logger.warn(`${path.basename(configPath)} already exists at ${cwd}.`);
    if (!opts.yes) {
      const { proceed } = await prompts({
        type: "confirm",
        name: "proceed",
        message: "Re-run init and overwrite?",
        initial: false,
      });
      if (!proceed) {
        logger.dim("Aborted.");
        return;
      }
    }
    config = await readConfig(cwd);
  }

  let preset = opts.preset === undefined ? config.preset : parsePreset(opts.preset);

  if (!opts.yes) {
    const presetChoices: prompts.Choice[] = THEME_PRESETS.map((name) => ({
      title: name,
      description: PRESET_DESCRIPTIONS[name],
      value: name,
    }));
    if (preset === undefined) {
      presetChoices.unshift({
        title: "Keep existing colors",
        description: "Preserve your custom palette during theme updates",
        value: "custom",
      });
    }
    const answers = await prompts([
      {
        type: "text",
        name: "componentsPath",
        message: "Where should components live?",
        initial: config.paths.components,
      },
      {
        type: "text",
        name: "themePath",
        message: "Where should theme tokens live?",
        initial: config.paths.theme,
      },
      {
        type: "text",
        name: "utilsPath",
        message: "Where should utils live?",
        initial: config.paths.utils,
      },
      {
        type: opts.preset ? null : "select",
        name: "preset",
        message: "Pick a theme:",
        initial: preset ? THEME_PRESETS.indexOf(preset) : 0,
        choices: presetChoices,
      },
    ]);

    if (!answers.componentsPath || !answers.themePath || !answers.utilsPath) {
      logger.dim("Cancelled.");
      return;
    }

    if (!opts.preset) {
      if (!answers.preset) {
        logger.dim("Cancelled.");
        return;
      }
      preset = answers.preset === "custom" ? undefined : parsePreset(answers.preset);
    }

    const paths = {
      components: answers.componentsPath,
      theme: answers.themePath,
      utils: answers.utilsPath,
    };
    const aliases = { ...config.aliases };
    for (const key of ["components", "theme", "utils"] as const) {
      if (paths[key] !== config.paths[key]) aliases[key] = deriveAlias(paths[key]);
    }
    config = { ...config, paths, aliases };
  }

  config = { ...config, preset, agentSkill: opts.agentSkill ?? config.agentSkill };
  const installState = await readInstallState(cwd);
  const plan = await resolveInstallPlan(["theme", "utils"], preset);
  await writeConfig(config, cwd);
  logger.success(`Wrote ${path.basename(configPath)}.`);

  logger.step(`Installing foundation (theme: ${pc.cyan(preset ?? "custom")} + utils)...`);
  await applyRegistryEntries(plan, config, cwd, { skipIfExists: true }, installState);
  await registerProjectSkill(cwd, config.agentSkill);

  console.log("");
  logger.success("stylesheet-ui is ready.");
  logger.dim("Next steps:");
  logger.dim(`  1. Wrap your app in <${pc.cyan("ThemeProvider")}> from ${pc.cyan(config.paths.theme)}.`);
  logger.dim(`  2. Run ${pc.cyan("npx stylesheet-ui list")} to see what's available.`);
  logger.dim(`  3. Run ${pc.cyan("npx stylesheet-ui add button")} to add your first component.`);
}

// Map a destination path to an import alias, mirroring the default mapping
// (`src/components/ui` -> `@/components/ui`). Strips a leading `src/` — the
// conventional root that `@/*` tsconfig paths point at — and prefixes `@/`.
// Consumers who use a different alias scheme can edit stylesheet-ui.json after.
function deriveAlias(p: string): string {
  const normalized = p
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+$/, "");
  return `@/${normalized.replace(/^src\//, "")}`;
}
