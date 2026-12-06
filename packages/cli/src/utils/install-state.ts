import path from "node:path";
import fs from "fs-extra";
import writeFileAtomic from "write-file-atomic";
import { CLI_VERSION } from "./paths";

const LOCKFILE = "stylesheet-ui.lock.json";
type Baseline = { sha256: string; registryVersion: string };

export async function withProjectLock(
  cwd: string,
  readOnly: boolean,
  run: () => Promise<void>,
): Promise<void> {
  if (readOnly) return run();

  const { lock } = await import("proper-lockfile");
  const release = await lock(cwd, {
    lockfilePath: path.join(cwd, `${LOCKFILE}.lock`),
    retries: { retries: 8, minTimeout: 100, maxTimeout: 500 },
  }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ELOCKED") {
      throw new Error("Another stylesheet-ui command is writing to this project. Try again when it finishes.");
    }
    throw error;
  });

  try {
    await run();
  } finally {
    await release();
  }
}

export async function readInstallState(cwd: string) {
  const filename = path.join(cwd, LOCKFILE);
  const files = new Map<string, Baseline>();
  try {
    const state = await fs.readJson(filename);
    if (state?.lockfileVersion !== 1 || !state.files ||
        typeof state.files !== "object" || Array.isArray(state.files)) {
      throw new Error("unrecognized lockfile format");
    }
    for (const [key, value] of Object.entries(state.files)) {
      const baseline = value as Baseline | null;
      if (!baseline || typeof baseline.sha256 !== "string" ||
          !/^[a-f0-9]{64}$/.test(baseline.sha256) ||
          typeof baseline.registryVersion !== "string") {
        throw new Error(`invalid baseline for ${key}`);
      }
      files.set(key, baseline);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new Error(`Cannot read ${LOCKFILE}: ${(error as Error).message}.`);
    }
  }

  const keyFor = (destination: string) => path.relative(cwd, destination).split(path.sep).join("/");
  let changed = false;
  return {
    hashFor(destination: string) {
      return files.get(keyFor(destination))?.sha256;
    },
    record(destination: string, sha256: string) {
      const key = keyFor(destination);
      if (files.get(key)?.sha256 === sha256) return;
      files.set(key, { sha256, registryVersion: CLI_VERSION });
      changed = true;
    },
    async save() {
      if (!changed) return;
      const sorted = Object.fromEntries([...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
      await writeFileAtomic(filename, JSON.stringify({ lockfileVersion: 1, files: sorted }, null, 2) + "\n");
    },
  };
}
