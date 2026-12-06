import { lstat, mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { logger } from "./utils/logger";

// Keep this entry stable. Detailed instructions come from the CLI in use.
const PROJECT_SKILL = `---
name: stylesheet-ui
description: Add, customize, or update stylesheet-ui components and themes in this Expo or React Native app.
---

# Work with stylesheet-ui

Run the project's CLI with \`skill\` to read its current workflow. Use \`skill init\`, \`skill view\`, \`skill add\`, or \`skill update\` for a focused step. Prefer the installed binary, for example \`npm exec --offline --no -- stylesheet-ui skill\`. If the project uses a pinned package invocation instead, keep that version and use its \`skill\` command.

If the CLI is unavailable, read \`stylesheet-ui.json\` and use its aliases to find the copied components and theme. Edit the local TypeScript source directly. Keep existing component edits and use \`update --diff\` to review incoming code when the CLI is available.
`;

export async function registerProjectSkill(cwd: string, enabled?: boolean): Promise<void> {
  if (enabled === false) return;

  const root = await realpath(cwd);
  const created: string[] = [];
  for (const host of [".agents", ".claude"]) {
    const relativeFile = `${host}/skills/stylesheet-ui/SKILL.md`;
    try {
      let directory = root;
      for (const segment of [host, "skills", "stylesheet-ui"]) {
        directory = path.join(directory, segment);
        await mkdir(directory).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "EEXIST") throw error;
        });
        if (!(await lstat(directory)).isDirectory()) {
          throw new Error(`${path.relative(root, directory)} is not a regular directory`);
        }
      }

      await writeFile(path.join(directory, "SKILL.md"), PROJECT_SKILL, { flag: "wx" });
      created.push(relativeFile);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
        logger.warn(`Could not register ${relativeFile}. ${(error as Error).message}`);
      }
    }
  }
  if (created.length) logger.info(`Registered agent guidance in ${created.join(" and ")}.`);
}
