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
const registryDir = path.resolve(path.dirname(fs.realpathSync(cli)), "..", "registry");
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

function readRegistry() {
  const entries = new Map();
  for (const file of fs.readdirSync(registryDir).filter((name) => name.endsWith(".json"))) {
    const entry = JSON.parse(fs.readFileSync(path.join(registryDir, file), "utf8").replace(/^\uFEFF/, ""));
    assert.equal(file, entry.name + ".json");
    entries.set(entry.name, entry);
  }
  return entries;
}

function consumerDependencies(name, entries) {
  const dependencies = { react: "*", "react-native": "*" };
  const visited = new Set();
  function visit(key) {
    if (visited.has(key)) return;
    visited.add(key);
    const entry = entries.get(key);
    assert.ok(entry, `Missing packed registry dependency ${key} for ${name}`);
    Object.assign(dependencies, entry.peerDependencies);
    for (const dep of entry.registryDependencies ?? []) visit(dep);
  }
  visit(name);
  return dependencies;
}

try {
  const entries = readRegistry();
  assert.ok(entries.has("theme") && entries.has("utils"), "Missing packed registry foundation");
  assert.ok([...entries.values()].some((entry) => entry.type === "component"), "Missing packed components");
  const typePaths = {};
  const paths = { components: "source/widgets", theme: "source/palette", utils: "source/helpers" };
  const sectionForType = { component: "components", theme: "theme", util: "utils" };
  for (const { name, type, files } of entries.values()) {
    const cwd = path.join(scratch, name);
    fs.mkdirSync(cwd);
    const dependencies = consumerDependencies(name, entries);
    for (const pkg of [...Object.keys(dependencies), "@types/react"]) linkPackage(cwd, pkg);
    writeJson(path.join(cwd, "package.json"), { private: true, dependencies });
    const aliases = {};
    for (const [section, dir] of Object.entries(paths)) {
      aliases[section] = `@app/${name}/${section}`;
      typePaths[aliases[section]] = [`./${name}/${dir}`];
      typePaths[`${aliases[section]}/*`] = [`./${name}/${dir}/*`];
    }
    writeJson(path.join(cwd, "stylesheet-ui.json"), { paths, aliases, preset: "blue" });
    // Install only this entry's closure. Running init here would add utils even
    // to the theme-only fixture and could hide an undeclared example import.
    run(cwd, "add", name, "--yes");
    const preview = stripVTControlCharacters(run(cwd, "update", name, "--diff")).split(/\r?\n/);
    for (const file of files) {
      const dest = path.join(fs.realpathSync(cwd), paths[sectionForType[type]], file.to);
      assert.ok(preview.includes(`unchanged: ${dest}`), `Unexpected preview for ${dest}:\n${preview.join("\n")}`);
    }
    const usage = stripVTControlCharacters(run(cwd, "view", name, "--usage"));
    const blocks = [...usage.matchAll(/^```tsx\r?\n([\s\S]*?)^```\r?$/gm)];
    assert.equal(blocks.length, 1, `Expected one TSX usage example for ${name}`);
    assert.ok(blocks[0][1].trim(), `Empty usage example for ${name}`);
    fs.writeFileSync(path.join(cwd, "source", "usage.tsx"), blocks[0][1]);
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
      noUncheckedSideEffectImports: true,
      types: [],
      paths: typePaths,
    },
    include: [...entries.keys()].map((name) => `${name}/source/**/*`),
  });
  execFileSync(process.execPath, [tsc, "-p", config], { stdio: "inherit" });
  console.log(`Installed, previewed, and typechecked all ${entries.size} registry entries and their usage examples.`);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
