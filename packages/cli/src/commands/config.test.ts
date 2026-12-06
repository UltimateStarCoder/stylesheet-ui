import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import fs from "fs-extra";
import { DEFAULT_CONFIG } from "../utils/paths";

async function scratch(t: TestContext): Promise<string> {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "ssui-config-test-"));
  t.after(() => fs.remove(cwd));
  return cwd;
}

function cli(cwd: string, ...args: string[]): string {
  const entry = path.resolve(__dirname, "../index.ts");
  return execFileSync(process.execPath, ["--import", require.resolve("tsx"), entry, ...args], {
    cwd,
    encoding: "utf8",
  });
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

test("view resolves dependencies and peers before init without writing files", async (t) => {
  const cwd = await scratch(t);
  const entries = JSON.parse(cli(cwd, "view", "select", "bottom-sheet", "--json"));
  assert.deepEqual(
    entries.map((entry: { name: string }) => entry.name),
    ["theme", "utils", "bottom-sheet", "list-item", "select"],
  );
  assert.equal(entries[2].peerDependencies["react-native-gesture-handler"], ">=3.0.0");
  assert.match(cli(cwd, "view", "select"), /Peer dependency: react-native-gesture-handler@>=3\.0\.0/);
  assert.throws(() => cli(cwd, "view", "unknown-entry", "--json"), /Unknown registry entry/);
  assert.deepEqual(await fs.readdir(cwd), []);
});
