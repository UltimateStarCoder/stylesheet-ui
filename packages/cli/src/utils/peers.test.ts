import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import fs from "fs-extra";
import { resolveRegistryEntries } from "../registry";
import type { RegistryEntry } from "../registry/schema";
import { warnPeerDependencies } from "./peers";

async function fixture(t: TestContext) {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "ssui-peers-"));
  t.after(() => fs.remove(cwd));
  const output = t.mock.method(console, "log", () => {});
  return {
    setManifest: (manifest: object) => fs.writeJson(path.join(cwd, "package.json"), manifest),
    async report(entries: RegistryEntry[], mode: "usage" | "install" = "usage") {
      output.mock.resetCalls();
      await warnPeerDependencies(entries, cwd, mode);
      return output.mock.calls.map((call) => call.arguments.join(" ")).join("\n");
    },
  };
}

test("Toast and Select require Reanimated 4 in either order", async (t) => {
  const { report, setManifest } = await fixture(t);
  const plan = await resolveRegistryEntries(["toast", "select"]);
  const reversed = await resolveRegistryEntries(["select", "toast"]);
  const expected = /react-native-reanimated@>=4\.0\.0/;
  assert.match(await report(plan), expected);
  assert.match(await report(reversed), expected);
  await setManifest({ dependencies: { "react-native-reanimated": "^3.1.0" } });
  assert.match(await report(plan, "install"), /react-native-reanimated@>=4\.0\.0.*project declares \^3\.1\.0/);
  await setManifest({ optionalDependencies: { "react-native-reanimated": "^4.1.0" } });
  assert.doesNotMatch(await report(reversed), /react-native-reanimated/);
});

test("a declared version must satisfy a shared alternative across all peer ranges", async (t) => {
  const { report, setManifest } = await fixture(t);
  const entries: RegistryEntry[] = ["^3 || ^5", "^4 || ^5"].map((range, index) => ({
    type: "component", name: `component-${index}`, files: [], peerDependencies: { shared: range },
  }));
  await setManifest({ dependencies: { shared: "^3 || ^4" } });
  assert.match(await report(entries), /shared@\(\^3 \|\| \^5\) and \(\^4 \|\| \^5\)/);
  await setManifest({ dependencies: { shared: "^5.2" } });
  assert.equal(await report(entries), "");
});
