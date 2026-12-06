import pc from "picocolors";

// Line-by-line diff using longest common subsequences.
// Green additions, red removals, and dim context preview the CLI's file updates.
export function unifiedDiff(
  before: string,
  after: string,
  options: { contextLines?: number } = {},
): string {
  const a = before.split("\n");
  const b = after.split("\n");
  const ops = lcsDiff(a, b);

  const ctx = options.contextLines ?? 2;
  const lines: string[] = [];
  const N = ops.length;

  // Collapse runs of unchanged context, keeping `ctx` lines around each change.
  let i = 0;
  while (i < N) {
    if (ops[i].kind === "same") {
      // Span the full run of unchanged lines [i, j).
      let j = i;
      while (j < N && ops[j].kind === "same") j++;
      const changeAhead = j < N;
      const changeBehind = lines.length > 0;

      // A whole-file no-op run (no change on either side) carries no signal.
      if (!changeAhead && !changeBehind) {
        i = j;
        continue;
      }

      // Show up to `ctx` lines trailing the previous change (the "head") and
      // up to `ctx` lines leading the next change (the "tail"). Either side is
      // empty when there's no change on that side — so leading context before
      // the first change and trailing context after the last change collapse
      // too, not just the gaps between changes.
      const headEnd = changeBehind ? Math.min(i + ctx, j) : i;
      const tailStart = changeAhead ? Math.max(j - ctx, i) : j;

      if (headEnd >= tailStart) {
        // Head and tail meet or overlap: nothing is hidden, show the whole run.
        for (let k = i; k < j; k++) lines.push(pc.dim(`  ${ops[k].line}`));
      } else {
        for (let k = i; k < headEnd; k++) lines.push(pc.dim(`  ${ops[k].line}`));
        lines.push(pc.dim(`  ...`));
        for (let k = tailStart; k < j; k++) lines.push(pc.dim(`  ${ops[k].line}`));
      }
      i = j;
    } else if (ops[i].kind === "remove") {
      lines.push(pc.red(`- ${ops[i].line}`));
      i++;
    } else {
      lines.push(pc.green(`+ ${ops[i].line}`));
      i++;
    }
  }

  return lines.join("\n");
}

type Op = { kind: "same" | "remove" | "add"; line: string };

// Each edit follows the longest remaining common subsequence. On a tie,
// remove first so repeated lines produce the same preview on every run.
function lcsDiff(a: string[], b: string[]): Op[] {
  const ops: Op[] = [];
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
    ops.push({ kind: "same", line: a[prefix] });
    prefix++;
  }

  let i = prefix;
  let j = prefix;
  if (i < a.length && j < b.length) {
    const shouldInsert = traceSmallEdits(a, b, prefix) ?? traceLcs(a, b, prefix);
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        ops.push({ kind: "same", line: a[i++] });
        j++;
      } else if (shouldInsert(i, j)) {
        ops.push({ kind: "add", line: b[j++] });
      } else {
        ops.push({ kind: "remove", line: a[i++] });
      }
    }
  }
  while (i < a.length) ops.push({ kind: "remove", line: a[i++] });
  while (j < b.length) ops.push({ kind: "add", line: b[j++] });
  return ops;
}

type ChooseInsertion = (i: number, j: number) => boolean;

// Search backwards from the end with Myers' algorithm. At each edit distance,
// the frontier records the earliest reachable source index on each diagonal
// (source index minus target index). Adjacent slots are two diagonals apart.
// Bound the search so heavily rewritten files can use the packed LCS trace.
function traceSmallEdits(a: string[], b: string[], prefix: number): ChooseInsertion | undefined {
  const delta = a.length - b.length;
  const limit = Math.min(64, a.length + b.length - 2 * prefix);
  if (Math.abs(delta) > limit) return undefined;

  const trace: number[][] = [];
  for (let distance = 0; distance <= limit; distance++) {
    const previous = trace[distance - 1];
    const frontier: number[] = [];
    trace.push(frontier);
    for (let slot = 0; slot <= distance; slot++) {
      const diagonal = delta - distance + 2 * slot;
      const remove = slot < distance ? previous[slot] - 1 : Infinity;
      const add = slot > 0 ? previous[slot - 1] : Infinity;
      let x = distance === 0 ? a.length : Math.min(remove, add);
      let y = x - diagonal;
      while (x > prefix && y > prefix && a[x - 1] === b[y - 1]) {
        x--;
        y--;
      }
      frontier.push(x);
      if (diagonal === 0 && x <= prefix) {
        // Replay forward. At every mismatch prefer removing a[i] if the
        // resulting diagonal can still reach the end in the remaining edits.
        let remaining = distance;
        return (i, j) => {
          remaining--;
          const previousFrontier = trace[remaining];
          const removeSlot = (i + 1 - j - delta + remaining) / 2;
          return removeSlot < 0 || removeSlot >= previousFrontier.length || i + 1 < previousFrontier[removeSlot];
        };
      }
    }
  }
  return undefined;
}

function traceLcs(a: string[], b: string[], prefix: number): ChooseInsertion {
  const rows = a.length - prefix;
  const columns = b.length - prefix;
  const bytesPerRow = Math.ceil(columns / 8);
  const insertions = new Uint8Array(rows * bytesPerRow);
  const scores = new Uint32Array(columns + 1);
  const lastColumn = new Map<string, number>();
  for (let col = 0; col < columns; col++) lastColumn.set(b[prefix + col], col);

  // Walk bottom-up. Reuse one row of scores and store one bit per remaining
  // pair of lines to identify insertions during the forward walk.
  for (let row = rows - 1; row >= 0; row--) {
    const line = a[prefix + row];
    // Past the last possible match, removing this source line is optimal and
    // the scores from the row below already apply.
    const last = lastColumn.get(line);
    if (last === undefined) continue;
    const offset = row * bytesPerRow;
    let diagonal = scores[last + 1];
    for (let col = last; col >= 0; col--) {
      const below = scores[col];
      if (line === b[prefix + col]) {
        scores[col] = diagonal + 1;
      } else if (scores[col + 1] > below) {
        scores[col] = scores[col + 1];
        insertions[offset + Math.floor(col / 8)] |= 1 << (col % 8);
      }
      diagonal = below;
    }
  }

  return (i, j) => {
    const col = j - prefix;
    const byte = insertions[(i - prefix) * bytesPerRow + Math.floor(col / 8)];
    return (byte & (1 << (col % 8))) !== 0;
  };
}
