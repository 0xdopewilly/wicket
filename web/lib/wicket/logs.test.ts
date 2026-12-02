import { test } from "node:test";
import assert from "node:assert/strict";
import { LOG_WINDOW, rangeSafe, scanBack } from "./logs.ts";

// A fake node that refuses ranges wider than `max` blocks, like publicnode's 10k/50k backends.
function node(max: bigint, events: bigint[]) {
  const calls: [bigint, bigint][] = [];
  const fn = async (from: bigint, to: bigint) => {
    calls.push([from, to]);
    if (to - from + 1n > max) throw new Error(`query exceeds max block range ${max}`);
    return events.filter((b) => b >= from && b <= to);
  };
  return { fn, calls };
}

test("rangeSafe splits a refused window until the node accepts it", async () => {
  const { fn } = node(3_000n, [100n, 5_000n, 9_999n]);
  const got = await rangeSafe(fn, 0n, 9_999n);
  assert.deepEqual(got.sort(), [100n, 5_000n, 9_999n].sort());
});

test("rangeSafe rethrows errors that aren't about range", async () => {
  await assert.rejects(rangeSafe(async () => { throw new Error("connection reset"); }, 0n, 50_000n), /connection reset/);
});

test("scanBack reads newest windows first and stops once it has enough", async () => {
  const head = 1_000_000n;
  const { fn, calls } = node(LOG_WINDOW, [head - 5n, head - 25_000n, 200_000n]);
  const got = await scanBack(fn, head, 0n, (all) => all.length >= 1, 2);
  assert.deepEqual(got, [head - 5n]);
  assert.equal(calls.length, 2, "one round of two windows");
  assert.equal(calls[0][1], head);
});

test("scanBack covers every block down to the floor exactly once", async () => {
  const { fn, calls } = node(LOG_WINDOW, []);
  await scanBack(fn, 123_456n, 100_000n);
  const covered = calls.reduce((n, [f, t]) => n + (t - f + 1n), 0n);
  assert.equal(covered, 123_456n - 100_000n + 1n);
  assert.equal(calls.at(-1)![0], 100_000n);
});
