import { Argument, Command } from "commander";
import { readBundledSkill, SKILL_TOPICS, type SkillTopic } from "./skill";
import { logger } from "./utils/logger";
import pkg from "../package.json";

async function main() {
  const program = new Command()
    .name("stylesheet-ui")
    .description("Add stylesheet-ui components to your Expo / React Native project.")
    .version(pkg.version)
    .addHelpText("after", () => `\nPrint one part of the workflow with stylesheet-ui skill <${SKILL_TOPICS.join("|")}>.\n\n${readBundledSkill()}`);

  program
    .command("init")
    .description("Initialize stylesheet-ui in your project.")
    .addHelpText("after", () => `\n${readBundledSkill("init")}`)
    .option("-y, --yes", "skip prompts, accept defaults", false)
    .option("--preset <name>", "theme preset: mono | blue | green | violet | rose")
    .option("--agent-skill", "enable project skill registration again")
    .option("--no-agent-skill", "skip project skill registration during init and later add or update commands")
    .action(async (opts) => {
      try {
        const { initCommand } = await import("./commands/init");
        await initCommand(opts);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }
    });

  program
    .command("add")
    .description("Add component(s) to your project.")
    .addHelpText("after", () => `\n${readBundledSkill("add")}`)
    .argument("<components...>", "component names (e.g. button input)")
    .option("-y, --yes", "skip prompts and refresh recorded unmodified files", false)
    .option("-f, --force", "overwrite even files with local edits", false)
    .option("-v, --verbose", "print one line per file copied", false)
    .option("-d, --dry-run", "preview what would be written without touching the filesystem", false)
    .option("--diff", "show a unified diff between existing files and the registry version", false)
    .action(async (components: string[], opts) => {
      try {
        const { addCommand } = await import("./commands/add");
        await addCommand(components, opts);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }
    });

  program
    .command("update")
    .alias("up")
    .description("Refresh installed component(s) from the registry. Omit names to update everything you've added.")
    .addHelpText("after", () => `\n${readBundledSkill("update")}`)
    .argument("[components...]", "component names; defaults to every installed component")
    .option("-y, --yes", "skip prompts and refresh recorded unmodified files", false)
    .option("-f, --force", "overwrite even files with local edits", false)
    .option("-v, --verbose", "print one line per file copied", false)
    .option("-d, --dry-run", "preview what would be written without touching the filesystem", false)
    .option("--diff", "show a unified diff between existing files and the registry version", false)
    .action(async (components: string[], opts) => {
      try {
        const { updateCommand } = await import("./commands/update");
        await updateCommand(components, opts);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }
    });

  program
    .command("list")
    .alias("ls")
    .description("List every component available in the registry.")
    .addHelpText("after", () => `\n${readBundledSkill("view")}`)
    .option("--json", "output as JSON (machine-readable, for tooling and agents)", false)
    .action(async (opts) => {
      try {
        const { listCommand } = await import("./commands/list");
        await listCommand(opts);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }
    });

  program
    .command("view")
    .description("Show registry files, dependencies, and peer requirements in install order.")
    .addHelpText("after", () => `\n${readBundledSkill("view")}`)
    .argument("<components...>", "registry names (e.g. select bottom-sheet)")
    .option("--json", "output as JSON (machine-readable, for tooling and agents)", false)
    .action(async (components: string[], opts) => {
      try {
        const { viewCommand } = await import("./commands/view");
        await viewCommand(components, opts);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }
    });

  program
    .command("skill")
    .description("Print the bundled workflow as Agent Skills Markdown.")
    .addArgument(new Argument("[topic]", "print a section of the workflow").choices(SKILL_TOPICS))
    .action((topic?: SkillTopic) => {
      process.stdout.write(readBundledSkill(topic));
    });

  await program.parseAsync(process.argv);
}

main();
