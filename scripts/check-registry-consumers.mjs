import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

// Each consumer can import only React, React Native, and its registry plan's
// peers. Unique TypeScript aliases keep one fixture from satisfying another.
const cli = path.resolve(process.argv[2]);
const fromShowcase = createRequire(new URL("../apps/docs-app/package.json", import.meta.url));
const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "stylesheet-consumers-"));

function run(cwd, ...args) {
  return execFileSync(process.execPath, [cli, ...args], {
    cwd, encoding: "utf8",
  });
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function linkPackage(cwd, name) {
  const source = fromShowcase.resolve.paths(name)
    .map((dir) => path.join(dir, name))
    .find((dir) => fs.existsSync(dir));
  assert.ok(source, `Missing showcase dependency ${name}`);
  const link = path.join(cwd, "node_modules", name);
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.symlinkSync(fs.realpathSync(source), link, "junction");
}

try {
  const entries = JSON.parse(run(scratch, "list", "--json")).filter((entry) => entry.type === "component");
  assert.ok(entries.length, "Expected components in the packed registry");
  const typePaths = {};
  const paths = { components: "source/widgets", theme: "source/palette", utils: "source/helpers" };
  for (const { name, files } of entries) {
    const cwd = path.join(scratch, name);
    fs.mkdirSync(cwd);
    const plan = JSON.parse(run(cwd, "view", name, "--json"));
    const dependencies = Object.assign({ react: "*", "react-native": "*" }, ...plan.map((item) => item.peerDependencies));
    for (const pkg of [...Object.keys(dependencies), "@types/react"]) linkPackage(cwd, pkg);
    writeJson(path.join(cwd, "package.json"), { private: true, dependencies });
    const aliases = {};
    for (const [section, dir] of Object.entries(paths)) {
      aliases[section] = `@app/${name}/${section}`;
      typePaths[`${aliases[section]}/*`] = [`./${name}/${dir}/*`];
    }
    writeJson(path.join(cwd, "stylesheet-ui.json"), { paths, aliases, preset: "blue" });
    run(cwd, "init", "--yes");
    run(cwd, "add", name, "--yes");
    const preview = stripVTControlCharacters(run(cwd, "update", name, "--diff")).split(/\r?\n/);
    for (const file of files) {
      const dest = path.join(fs.realpathSync(cwd), paths.components, file.to);
      assert.ok(preview.includes(`unchanged: ${dest}`), `Unexpected preview for ${dest}:\n${preview.join("\n")}`);
    }
  }
  const config = path.join(scratch, "tsconfig.json");
  writeJson(config, {
    compilerOptions: {
      target: "ES2020",
      module: "ESNext",
      moduleResolution: "bundler",
      jsx: "react-jsx",
      strict: true,
      skipLibCheck: true,
      esModuleInterop: true,
      noEmit: true,
      types: [],
      paths: typePaths,
    },
    include: entries.map(({ name }) => `${name}/source/**/*`),
  });
  execFileSync(process.execPath, [tsc, "-p", config], { stdio: "inherit" });
  console.log(`Installed, previewed, and typechecked all ${entries.length} registry components individually.`);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
