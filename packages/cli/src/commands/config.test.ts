import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { promisify, stripVTControlCharacters } from "node:util";
import fs from "fs-extra";
import { DEFAULT_CONFIG } from "../utils/paths";

async function scratch(t: TestContext): Promise<string> {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "ssui-config-test-"));
  t.after(() => fs.remove(cwd));
  return cwd;
}

function cliArgs(args: string[]): string[] {
  const entry = path.resolve(__dirname, "../index.ts");
  return ["--import", require.resolve("tsx"), entry, ...args];
}

function cli(cwd: string, ...args: string[]): string {
  return execFileSync(process.execPath, cliArgs(args), {
    cwd,
    encoding: "utf8",
  });
}

type InstallLock = {
  lockfileVersion: number;
  files: Record<string, { sha256: string; registryVersion: string }>;
};

function hash(contents: Buffer | string): string {
  return createHash("sha256").update(contents).digest("hex");
}

test("a selected preset supplies colors for diff, add and update", async (t) => {
  const cwd = await scratch(t);
  cli(cwd, "init", "--yes", "--preset", "blue");
  assert.equal((await fs.readJson(path.join(cwd, "stylesheet-ui.json"))).preset, "blue");
  const colorsPath = path.join(cwd, DEFAULT_CONFIG.paths.theme, "colors.ts");
  const blue = await fs.readFile(colorsPath, "utf8");
  assert.match(blue, /#3B82F6/i);
  assert.match(cli(cwd, "update", "--diff"), /unchanged: .*colors\.ts/);
  await fs.remove(colorsPath);
  cli(cwd, "add", "button", "--yes");
  assert.equal(await fs.readFile(colorsPath, "utf8"), blue);
  await fs.writeFile(colorsPath, "local edits");
  cli(cwd, "update", "--force");
  assert.equal(await fs.readFile(colorsPath, "utf8"), blue);
});

test("legacy updates recognize installed colors and re-init retains custom paths and aliases", async (t) => {
  const cwd = await scratch(t);
  const paths = { components: "src/widgets", theme: "design/tokens", utils: "design/utils" };
  const aliases = { components: "$widgets", theme: "$theme", utils: "$utils" };
  const configPath = path.join(cwd, "stylesheet-ui.json");
  await fs.writeJson(configPath, { paths, aliases });
  const colorsPath = path.join(cwd, paths.theme, "colors.ts");
  const rosePath = path.resolve(__dirname, "../../registry/files/theme/presets/rose.ts");
  const rose = await fs.readFile(rosePath, "utf8");
  await fs.outputFile(colorsPath, rose);

  cli(cwd, "update", "theme", "--force");
  assert.equal(await fs.readFile(colorsPath, "utf8"), rose);
  cli(cwd, "init", "--yes");
  const config = await fs.readJson(configPath);
  assert.deepEqual(config.paths, paths);
  assert.deepEqual(config.aliases, aliases);
  assert.equal(config.preset, "rose");
  cli(cwd, "add", "button", "--yes");
  const button = await fs.readFile(path.join(cwd, paths.components, "button.tsx"), "utf8");
  assert.match(button, /from "\$utils\//);
});

test("legacy custom colors survive forced updates until the user selects a preset", async (t) => {
  const cwd = await scratch(t);
  const configPath = path.join(cwd, "stylesheet-ui.json");
  await fs.writeJson(configPath, { paths: DEFAULT_CONFIG.paths, aliases: DEFAULT_CONFIG.aliases });
  const colorsPath = path.join(cwd, DEFAULT_CONFIG.paths.theme, "colors.ts");
  await fs.outputFile(colorsPath, "custom palette");
  cli(cwd, "init", "--yes");
  cli(cwd, "update", "theme", "--force");
  assert.equal(await fs.readFile(colorsPath, "utf8"), "custom palette");
  cli(cwd, "init", "--yes", "--preset", "blue");
  assert.equal(await fs.readFile(colorsPath, "utf8"), "custom palette");
  cli(cwd, "update", "theme", "--force");
  assert.match(await fs.readFile(colorsPath, "utf8"), /#3B82F6/i);
});

test("Select warns about incompatible gesture-handler versions on add and update", async (t) => {
  const cwd = await scratch(t);
  const packagePath = path.join(cwd, "package.json");
  await fs.writeJson(packagePath, { dependencies: { "react-native-gesture-handler": "~2.30.0" } });
  cli(cwd, "init", "--yes");
  const warning = /react-native-gesture-handler@>=3\.0\.0.*project declares ~2\.30\.0/;
  assert.match(cli(cwd, "add", "select", "--yes"), warning);
  assert.match(cli(cwd, "update", "--yes"), warning);
  await fs.writeJson(packagePath, { dependencies: { "react-native-gesture-handler": "~3.3.0" } });
  assert.doesNotMatch(cli(cwd, "update", "--yes"), /project declares ~3\.3\.0/);
});

test("peer installation instructions recognize both Bun lockfile formats", async (t) => {
  const cwd = await scratch(t);
  await fs.writeJson(path.join(cwd, "package.json"), { name: "bun-app" });
  cli(cwd, "init", "--yes");

  for (const lockfile of ["bun.lock", "bun.lockb"]) {
    const lockPath = path.join(cwd, lockfile);
    await fs.ensureFile(lockPath);
    assert.match(cli(cwd, "add", "select", "--yes"), /bun add react-native-gesture-handler/);
    await fs.remove(lockPath);
  }
});

test("view resolves dependencies and peers before init without writing files", async (t) => {
  const cwd = await scratch(t);
  const details = cli(cwd, "view", "select", "bottom-sheet");
  assert.deepEqual(
    Array.from(details.matchAll(/^([\w-]+) \((?:theme|util|component)\)$/gm), ([, name]) => name),
    ["theme", "utils", "bottom-sheet", "list-item", "select"],
  );
  assert.match(details, /Peer dependency: react-native-gesture-handler@>=3\.0\.0/);
  assert.throws(() => cli(cwd, "view", "unknown-entry", "--usage"), /Unknown registry entry/);
  const usage = cli(cwd, "view", "select", "--usage");
  assert.match(usage, /from "@\/components\/ui\/select"/);
  assert.match(usage, /react-native-gesture-handler@>=3\.0\.0/);
  assert.deepEqual(await fs.readdir(cwd), []);
});

test("usage prints only requested examples with configured aliases and outstanding peers", async (t) => {
  const cwd = await scratch(t);
  const config = {
    paths: { components: "src/widgets", theme: "src/tokens", utils: "src/helpers" },
    aliases: { components: "$widgets", theme: "$theme", utils: "$utils" },
    preset: "blue",
  };
  const dependencies = {
    expo: "*",
    "react-native-gesture-handler": "~2.30.0",
    "react-native-safe-area-context": "^5.0.0",
  };
  await fs.writeJson(path.join(cwd, "stylesheet-ui.json"), config);
  await fs.writeJson(path.join(cwd, "package.json"), { dependencies });
  const source = path.join(cwd, config.paths.components, "select.tsx");
  await fs.outputFile(source, "// custom component");
  const usage = cli(cwd, "view", "select", "theme", "select", "--usage");
  assert.equal(usage.match(/^```tsx$/gm)?.length, 2);
  assert.match(usage, /from "\$widgets\/select"/);
  assert.match(usage, /from "\$theme"/);
  assert.match(usage, /src[/\\]widgets[/\\]select\.tsx/);
  const warnings = usage.slice(usage.lastIndexOf("```") + 3);
  assert.match(warnings, /react-native-gesture-handler@>=3\.0\.0.*project declares ~2\.30\.0/);
  assert.match(warnings, /npx expo install .*react-native-worklets/);
  assert.doesNotMatch(warnings, /react-native-safe-area-context/);
  assert.equal(await fs.readFile(source, "utf8"), "// custom component");
  assert.deepEqual((await fs.readdir(cwd)).sort(), ["package.json", "src", "stylesheet-ui.json"]);
});

test("safe updates use the installed bytes and preserve modified and untracked copies", async (t) => {
  const cwd = await scratch(t);
  const paths = { components: "src/widgets", theme: "src/theme", utils: "src/utils" };
  const aliases = { ...DEFAULT_CONFIG.aliases, components: "$widgets", utils: "$tools" };
  await fs.writeJson(path.join(cwd, "stylesheet-ui.json"), { paths, aliases });
  cli(cwd, "init", "--yes");
  cli(cwd, "add", "button", "card", "input", "--yes");

  const lockPath = path.join(cwd, "stylesheet-ui.lock.json");
  const lock: InstallLock = await fs.readJson(lockPath);
  const button = "src/widgets/button.tsx";
  const card = "src/widgets/card.tsx";
  const input = "src/widgets/input.tsx";
  const latestButton = await fs.readFile(path.join(cwd, button), "utf8");
  const latestCard = await fs.readFile(path.join(cwd, card), "utf8");
  assert.equal(lock.lockfileVersion, 1);
  assert.match(latestButton, /from "\$tools\//);
  assert.equal(lock.files[button].sha256, hash(latestButton));
  assert.equal(lock.files["src/theme/colors.ts"].sha256, hash(await fs.readFile(path.join(cwd, "src/theme/colors.ts"))));

  const oldButton = latestButton + "\n// From an older registry release\n";
  const oldCard = latestCard + "\n// From an older registry release\n";
  const editedCard = oldCard + "\n// This app's edit\n";
  const oldInput = "// An existing copy with no baseline\n";
  const existingFiles = { [button]: oldButton, [card]: editedCard, [input]: oldInput };
  lock.files[button] = { sha256: hash(oldButton), registryVersion: "0.0.1" };
  lock.files[card] = { sha256: hash(oldCard), registryVersion: "0.0.1" };
  delete lock.files[input];
  await fs.writeJson(lockPath, lock);
  for (const [file, contents] of Object.entries(existingFiles)) {
    await fs.writeFile(path.join(cwd, file), contents);
  }

  const beforePreview = await fs.readFile(lockPath, "utf8");
  const dryRun = cli(cwd, "update", "button", "card", "input", "--yes", "--dry-run");
  assert.match(dryRun, /would overwrite: .*button\.tsx/);
  assert.match(dryRun, /would preserve .*card\.tsx/);
  assert.match(dryRun, /would preserve .*input\.tsx/);
  const diff = stripVTControlCharacters(cli(cwd, "update", "card", "--diff"));
  assert.match(diff, /^- \/\/ This app's edit$/m);
  assert.equal(await fs.readFile(lockPath, "utf8"), beforePreview);
  for (const [file, contents] of Object.entries(existingFiles)) {
    assert.equal(await fs.readFile(path.join(cwd, file), "utf8"), contents);
  }

  cli(cwd, "update", "button", "card", "input", "--yes");
  const updated: InstallLock = await fs.readJson(lockPath);
  assert.equal(await fs.readFile(path.join(cwd, button), "utf8"), latestButton);
  assert.equal(updated.files[button].sha256, hash(latestButton));
  assert.equal(updated.files[button].registryVersion, DEFAULT_CONFIG.version);
  assert.equal(await fs.readFile(path.join(cwd, card), "utf8"), editedCard);
  assert.deepEqual(updated.files[card], lock.files[card]);
  assert.equal(await fs.readFile(path.join(cwd, input), "utf8"), oldInput);
  assert.equal(updated.files[input], undefined);

  cli(cwd, "update", "card", "--force");
  assert.equal(await fs.readFile(path.join(cwd, card), "utf8"), latestCard);
  assert.equal((await fs.readJson(lockPath) as InstallLock).files[card].sha256, hash(latestCard));
});

test("a Windows checkout previews and safely installs updates from an LF baseline", async (t) => {
  const cwd = await scratch(t);
  cli(cwd, "init", "--yes");
  cli(cwd, "add", "button", "--yes");
  const button = "src/components/ui/button.tsx";
  const file = path.join(cwd, button);
  const lockPath = path.join(cwd, "stylesheet-ui.lock.json");
  const latest = (await fs.readFile(file, "utf8")).replaceAll("\r\n", "\n");
  const crlf = (text: string) => text.replaceAll("\n", "\r\n");
  const lock: InstallLock = await fs.readJson(lockPath);
  lock.files[button].sha256 = hash(latest);
  await fs.writeJson(lockPath, lock);
  const before = await fs.readFile(lockPath);
  await fs.writeFile(file, crlf(latest));
  assert.match(cli(cwd, "update", "button", "--diff"), /unchanged: .*button\.tsx/);
  cli(cwd, "update", "button", "--yes");
  assert.deepEqual(await fs.readFile(lockPath), before);

  const previous = "// from an older release\n" + latest;
  lock.files[button] = { sha256: hash(previous), registryVersion: "0.0.1" };
  await fs.writeJson(lockPath, lock);
  await fs.writeFile(file, crlf(previous));
  const preview = stripVTControlCharacters(cli(cwd, "update", "button", "--diff"));
  assert.deepEqual(preview.split("\n").filter((line) => /^[+-] /.test(line)), ["- // from an older release"]);
  assert.match(cli(cwd, "update", "button", "--yes", "--dry-run"), /would overwrite: .*button\.tsx/);
  assert.equal(await fs.readFile(file, "utf8"), crlf(previous));
  cli(cwd, "update", "button", "--yes");
  assert.equal(await fs.readFile(file, "utf8"), crlf(latest));
  assert.equal((await fs.readJson(lockPath) as InstallLock).files[button].sha256, hash(crlf(latest)));

  const customized = crlf("// app customization\n" + latest);
  await fs.writeFile(file, customized);
  assert.match(cli(cwd, "update", "button", "--yes"), /preserved .*button\.tsx/);
  assert.equal(await fs.readFile(file, "utf8"), customized);
});

test("a failed install records earlier writes so retry can continue safely", async (t) => {
  const cwd = await scratch(t);
  cli(cwd, "init", "--yes");
  const components = DEFAULT_CONFIG.paths.components;
  const button = path.posix.join(components, "button.tsx");
  const card = path.posix.join(components, "card.tsx");
  const lockPath = path.join(cwd, "stylesheet-ui.lock.json");
  await fs.ensureDir(path.join(cwd, card));

  assert.throws(() => cli(cwd, "add", "button", "card", "--yes"), /EISDIR|EPERM|EACCES/);
  const partial: InstallLock = await fs.readJson(lockPath);
  assert.equal(partial.files[button].sha256, hash(await fs.readFile(path.join(cwd, button))));
  assert.equal(partial.files[card], undefined);
  await fs.remove(path.join(cwd, card));

  cli(cwd, "add", "button", "card", "--yes");
  const complete: InstallLock = await fs.readJson(lockPath);
  assert.deepEqual(complete.files[button], partial.files[button]);
  assert.equal(complete.files[card].sha256, hash(await fs.readFile(path.join(cwd, card))));
});

test("concurrent adds retain both baselines", async (t) => {
  const cwd = await scratch(t);
  cli(cwd, "init", "--yes");
  const exec = promisify(execFile);
  await Promise.all(["button", "card"].map((name) =>
    exec(process.execPath, cliArgs(["add", name, "--yes"]), { cwd }),
  ));

  const lock: InstallLock = await fs.readJson(path.join(cwd, "stylesheet-ui.lock.json"));
  for (const name of ["button", "card"]) {
    const file = path.posix.join(DEFAULT_CONFIG.paths.components, `${name}.tsx`);
    assert.equal(lock.files[file].sha256, hash(await fs.readFile(path.join(cwd, file))));
  }
});

test("existing identical files are adopted but invalid lockfiles block writes", async (t) => {
  const cwd = await scratch(t);
  cli(cwd, "init", "--yes");
  cli(cwd, "add", "button", "--yes");
  const lockPath = path.join(cwd, "stylesheet-ui.lock.json");
  const button = path.posix.join(DEFAULT_CONFIG.paths.components, "button.tsx");
  const card = path.join(cwd, DEFAULT_CONFIG.paths.components, "card.tsx");
  const original = await fs.readFile(path.join(cwd, button));
  await fs.remove(lockPath);

  cli(cwd, "update", "button", "--yes");
  const adopted: InstallLock = await fs.readJson(lockPath);
  assert.equal(adopted.files[button].sha256, hash(original));
  const invalid = '{"lockfileVersion":2,"files":{}}\n';
  await fs.writeFile(lockPath, invalid);

  assert.throws(() => cli(cwd, "add", "card", "--yes"), /Cannot read stylesheet-ui\.lock\.json/);
  assert.equal(await fs.readFile(lockPath, "utf8"), invalid);
  assert.equal(await fs.pathExists(card), false);
});
