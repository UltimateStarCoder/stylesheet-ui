import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import fs from "fs-extra";
import { copyFileSafely } from "./fs";

// copyFileSafely is the single chokepoint for every irreversible write the CLI
// makes, so its overwrite policy gets table-driven coverage. Each test runs in
// a throwaway temp dir and silences per-file logging.
async function scratch(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "ssui-fs-test-"));
}

test("adds a new file when the destination is absent", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "nested", "dest.txt");
  await fs.writeFile(from, "hello", "utf8");

  const result = await copyFileSafely(from, to, { silent: true });

  assert.equal(result, "added");
  assert.equal(await fs.readFile(to, "utf8"), "hello");
});

test("skipIfExists leaves an existing file untouched", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, "registry version", "utf8");
  await fs.writeFile(to, "user version", "utf8");

  const result = await copyFileSafely(from, to, { skipIfExists: true, silent: true });

  assert.equal(result, "skipped");
  assert.equal(await fs.readFile(to, "utf8"), "user version");
});

test("--force overwrites unconditionally", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, "fresh", "utf8");
  await fs.writeFile(to, "edited by user", "utf8");

  const result = await copyFileSafely(from, to, { force: true, silent: true });

  assert.equal(result, "overwritten");
  assert.equal(await fs.readFile(to, "utf8"), "fresh");
});

test("--yes records an identical file without rewriting it", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  // Pristine == on-disk content matches what the registry would write.
  await fs.writeFile(from, "pristine", "utf8");
  await fs.writeFile(to, "pristine", "utf8");

  const original = await fs.stat(to);
  const baselines: string[] = [];
  const result = await copyFileSafely(from, to, {
    yes: true,
    silent: true,
    recordBaseline: (sha256) => baselines.push(sha256),
  });

  assert.equal(result, "skipped");
  assert.equal((await fs.stat(to)).mtimeMs, original.mtimeMs);
  assert.equal(baselines.length, 1);
});

test("--yes preserves a locally-modified file", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, "registry version", "utf8");
  await fs.writeFile(to, "my local edits", "utf8");

  const result = await copyFileSafely(from, to, { yes: true, silent: true });

  assert.equal(result, "preserved");
  assert.equal(await fs.readFile(to, "utf8"), "my local edits");
});

test("an LF checkout can update from a recorded CRLF baseline", async (t) => {
  const dir = await scratch();
  t.after(() => fs.remove(dir));
  const from = path.join(dir, "source.ts");
  const to = path.join(dir, "dest.ts");
  await fs.writeFile(from, "new\r\nend\r\n");
  await fs.writeFile(to, "old\nend\n");
  const baselineHash = createHash("sha256").update("old\r\nend\r\n").digest("hex");
  assert.equal(await copyFileSafely(from, to, { yes: true, silent: true, baselineHash }), "overwritten");
  assert.equal(await fs.readFile(to, "utf8"), "new\nend\n");
});

test("mixed endings and non-text files are compared byte for byte", async (t) => {
  const dir = await scratch();
  t.after(() => fs.remove(dir));
  for (const [name, original, local] of [
    ["mixed.ts", "old\nlast\n", "old\r\nlast\n"],
    ["bare-cr.ts", "ol\rd\n", "ol\rd\r\n"],
    ["image.bin", "old\n", "old\r\n"],
    ["invalid.ts", "\xff\n", "\xff\r\n"],
    ["nul.ts", "\0\n", "\0\r\n"],
  ]) {
    const from = path.join(dir, "source");
    const to = path.join(dir, name);
    const localBytes = Buffer.from(local, "latin1");
    const baselineHash = createHash("sha256").update(Buffer.from(original, "latin1")).digest("hex");
    await fs.writeFile(from, "new\n");
    await fs.writeFile(to, localBytes);
    assert.equal(await copyFileSafely(from, to, { yes: true, silent: true, baselineHash }), "preserved", name);
    assert.deepEqual(await fs.readFile(to), localBytes, name);
  }
});

test("--dry-run reports intent without writing", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, "hello", "utf8");

  const result = await copyFileSafely(from, to, { dryRun: true, silent: true });

  assert.equal(result, "would-add");
  assert.equal(await fs.pathExists(to), false);
});

test("--diff on a new file reports would-add without writing", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, "hello", "utf8");

  const result = await copyFileSafely(from, to, { diff: true, silent: true });

  assert.equal(result, "would-add");
  assert.equal(await fs.pathExists(to), false);
});

test("--diff on an identical file reports would-skip", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, "same", "utf8");
  await fs.writeFile(to, "same", "utf8");

  const result = await copyFileSafely(from, to, { diff: true, silent: true });

  assert.equal(result, "would-skip");
});

test("transform is applied to written content", async () => {
  const dir = await scratch();
  const from = path.join(dir, "source.txt");
  const to = path.join(dir, "dest.txt");
  await fs.writeFile(from, 'from "../theme/tokens"', "utf8");

  const result = await copyFileSafely(from, to, {
    silent: true,
    transform: (c) => c.replace("../theme", "@/theme"),
  });

  assert.equal(result, "added");
  assert.equal(await fs.readFile(to, "utf8"), 'from "@/theme/tokens"');
});
