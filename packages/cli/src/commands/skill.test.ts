import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

const AGENTS_SKILL = ".agents/skills/stylesheet-ui/SKILL.md";
const CLAUDE_SKILL = ".claude/skills/stylesheet-ui/SKILL.md";

async function fixture(t: TestContext) {
  const cwd = await mkdtemp(path.join(tmpdir(), "ssui-skill-test-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const entry = path.resolve(__dirname, "../index.ts");
  const run = (...args: string[]) =>
    execFileSync(process.execPath, ["--import", require.resolve("tsx"), entry, ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  return { cwd, run };
}

test("bundled skill is available from root help and as plain Markdown without initializing a project", async (t) => {
  const { cwd, run } = await fixture(t);
  const skill = await readFile(path.resolve(__dirname, "../../skills/stylesheet-ui/SKILL.md"), "utf8");
  assert.equal(run("skill"), skill);
  assert.ok(run("--help").includes(skill));
  assert.ok(run("help").includes(skill));
  assert.ok(!run("add", "--help").includes(skill));
  for (const topic of ["init", "view", "add", "update"]) {
    const section = run("skill", topic);
    assert.ok(section.startsWith("## "));
    assert.ok(skill.includes(section));
    assert.ok(run(topic, "--help").includes(section));
  }
  assert.ok(run("list", "--help").includes(run("skill", "view")));
  assert.throws(() => run("skill", "unknown-topic"), /Allowed choices are init, view, add, update/);
  assert.match(run("list"), /Components/);
  assert.match(run("view", "select", "--usage"), /onValueChange/);
  assert.throws(() => run("list", "--json"), /unknown option '--json'/);
  assert.throws(() => run("view", "select", "--json"), /unknown option '--json'/);
  assert.deepEqual(await readdir(cwd), []);
});

test("init registers both project skills and preserves existing guidance", async (t) => {
  const { cwd, run } = await fixture(t);
  const agentsPath = path.join(cwd, AGENTS_SKILL);
  const claudePath = path.join(cwd, CLAUDE_SKILL);
  run("init", "--yes");

  const bootstrap = await readFile(agentsPath, "utf8");
  assert.match(bootstrap, /^---\nname: stylesheet-ui\n/);
  assert.match(bootstrap, /npm exec --offline --no -- stylesheet-ui skill/);
  assert.equal(await readFile(claudePath, "utf8"), bootstrap);
  await writeFile(agentsPath, "Project-authored guidance\n");

  run("init", "--yes");
  run("update", "--yes");
  assert.equal(await readFile(agentsPath, "utf8"), "Project-authored guidance\n");
  assert.equal(await readFile(claudePath, "utf8"), bootstrap);
});

test("legacy projects register on add or update, while previews and opt-out stay read-only for skills", async (t) => {
  const { cwd, run } = await fixture(t);
  const agentsPath = path.join(cwd, AGENTS_SKILL);
  const claudePath = path.join(cwd, CLAUDE_SKILL);
  const configPath = path.join(cwd, "stylesheet-ui.json");
  run("init", "--yes", "--no-agent-skill");
  run("init", "--yes");
  run("add", "button", "--yes");
  run("update", "--yes");
  const config = JSON.parse(await readFile(configPath, "utf8"));
  assert.equal(config.agentSkill, false);
  await assert.rejects(readFile(agentsPath), { code: "ENOENT" });
  await assert.rejects(readFile(claudePath), { code: "ENOENT" });

  delete config.agentSkill;
  await writeFile(configPath, JSON.stringify(config));
  for (const command of ["add", "update"]) {
    run(command, "button", "--dry-run");
    run(command, "button", "--diff");
  }
  await assert.rejects(readFile(agentsPath), { code: "ENOENT" });
  await assert.rejects(readFile(claudePath), { code: "ENOENT" });

  run("add", "button", "--yes");
  const bootstrap = await readFile(agentsPath, "utf8");
  assert.equal(await readFile(claudePath, "utf8"), bootstrap);
  await rm(claudePath);
  run("update", "button", "--yes");
  assert.equal(await readFile(claudePath, "utf8"), bootstrap);

  run("init", "--yes", "--no-agent-skill");
  await rm(claudePath);
  run("init", "--yes", "--agent-skill");
  assert.equal(await readFile(claudePath, "utf8"), bootstrap);
});

test("registration does not write through a project skill directory symlink", async (t) => {
  const { cwd, run } = await fixture(t);
  const external = await mkdtemp(path.join(tmpdir(), "ssui-skill-external-"));
  t.after(() => rm(external, { recursive: true, force: true }));
  await symlink(external, path.join(cwd, ".agents"), "junction");
  await mkdir(path.join(cwd, ".claude"));
  await symlink(external, path.join(cwd, ".claude", "skills"), "junction");

  assert.match(run("init", "--yes"), /Could not register/);
  assert.deepEqual(await readdir(external), []);
});
