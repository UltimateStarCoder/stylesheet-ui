import test from "node:test";
import assert from "node:assert/strict";
import { unifiedDiff } from "./diff";

const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");

test("ambiguous matches keep deletion-first ordering and the earliest equal line", () => {
  assert.deepEqual(stripAnsi(unifiedDiff("a\nb", "b\na")).split("\n"), [
    "- a", "  b", "+ a",
  ]);
  assert.deepEqual(stripAnsi(unifiedDiff("a", "b\na\na")).split("\n"), [
    "+ b", "  a", "+ a",
  ]);
});

test("retains insertions on either side of a packed trace byte boundary", () => {
  const middle = Array.from({ length: 6 }, (_, i) => `line ${i}`);
  // Enough additional deletions to exercise the fallback for large rewrites.
  const obsolete = Array.from({ length: 70 }, (_, i) => `obsolete ${i}`);
  const before = ["old", ...middle, "tail", ...obsolete];
  const after = ["new", ...middle, "insert 1", "insert 2", "tail"];
  const out = stripAnsi(unifiedDiff(before.join("\n"), after.join("\n"), { contextLines: 12 }));
  assert.deepEqual(out.split("\n"), [
    "- old", "+ new", ...middle.map((line) => "  " + line),
    "+ insert 1", "+ insert 2", "  tail", ...obsolete.map((line) => "- " + line),
  ]);
});

test("large rewrites retain their common line and remove first within each hunk", () => {
  const oldLines = Array.from({ length: 180 }, (_, i) => `old ${i}`);
  const newLines = Array.from({ length: 180 }, (_, i) => `new ${i}`);
  const withAnchor = (lines: string[]) => [...lines.slice(0, 90), "shared", ...lines.slice(90)];
  const diff = unifiedDiff(withAnchor(oldLines).join("\n"), withAnchor(newLines).join("\n"));
  const removed = oldLines.map((line) => "- " + line);
  const added = newLines.map((line) => "+ " + line);
  assert.deepEqual(stripAnsi(diff).split("\n"), [
    ...removed.slice(0, 90), ...added.slice(0, 90), "  shared",
    ...removed.slice(90), ...added.slice(90),
  ]);
});

test("a shortened score row retains matches beyond its last column", () => {
  const obsolete = Array.from({ length: 70 }, (_, i) => `old ${i}`);
  const before = [...obsolete, "a", "a", "b"].join("\n");
  const out = stripAnsi(unifiedDiff(before, "b\na\nb"));
  assert.deepEqual(out.split("\n"), [
    ...obsolete.map((line) => "- " + line), "- a", "+ b", "  a", "  b",
  ]);
});

test("collapses leading and trailing context around a mid-file change", () => {
  const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join("\n");
  const after = before.replace("line 10", "line 10 CHANGED");

  const out = stripAnsi(unifiedDiff(before, after));

  // The hidden head and tail are both marked.
  assert.match(out, /\.\.\./);
  // Distant context (line 1) is dropped, not printed in full.
  assert.doesNotMatch(out, /^ {2}line 1$/m);
  // The change itself and its near context survive.
  assert.match(out, /^- line 10$/m);
  assert.match(out, /^\+ line 10 CHANGED$/m);
  assert.match(out, /^ {2}line 9$/m);
  // Far fewer lines than the full 20-line file.
  assert.ok(
    out.split("\n").length < 12,
    `expected a collapsed hunk, got:\n${out}`,
  );
});

test("collapses context after a change near the top", () => {
  const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join("\n");
  const after = before.replace("line 2", "line 2 CHANGED");

  const out = stripAnsi(unifiedDiff(before, after));

  assert.match(out, /^ {2}line 1$/m); // immediate context kept
  assert.match(out, /\.\.\./); // trailing tail collapsed
  assert.doesNotMatch(out, /^ {2}line 18$/m);
});

test("does not collapse a file shorter than the context window", () => {
  const out = stripAnsi(unifiedDiff("a\nb\nc", "a\nB\nc"));

  assert.doesNotMatch(out, /\.\.\./);
  assert.match(out, /^- b$/m);
  assert.match(out, /^\+ B$/m);
});
