// eth_getLogs over wide block ranges on public BSC endpoints. Limits differ from node to node
// (publicnode answers 10k or 50k blocks depending on which backend takes the call), so the scan
// uses 10k windows, runs several at once, and splits any window that still gets refused.

export type RangeFn<T> = (from: bigint, to: bigint) => Promise<T[]>;

export const LOG_WINDOW = 10_000n;
const MIN_SPLIT = 1_000n;

function isRangeError(e: unknown): boolean {
  const parts = [e instanceof Error ? e.message : String(e), (e as { details?: string })?.details ?? ""];
  return /range|too many|limit|exceed|10000|results/i.test(parts.join(" "));
}

/** One window; halves it until the node accepts it. */
export async function rangeSafe<T>(fn: RangeFn<T>, from: bigint, to: bigint): Promise<T[]> {
  try {
    return await fn(from, to);
  } catch (e) {
    if (to - from < MIN_SPLIT || !isRangeError(e)) throw e;
    const mid = from + (to - from) / 2n;
    const [a, b] = await Promise.all([rangeSafe(fn, from, mid), rangeSafe(fn, mid + 1n, to)]);
    return [...a, ...b];
  }
}

/**
 * Scan from `head` down to `floor`, newest windows first, `parallel` windows per round, until
 * `enough` returns true for everything found so far (or the floor is reached).
 */
export async function scanBack<T>(
  fn: RangeFn<T>,
  head: bigint,
  floor: bigint,
  enough: (found: T[]) => boolean = () => false,
  parallel = 8,
): Promise<T[]> {
  const out: T[] = [];
  let to = head;
  while (to >= floor) {
    const round: [bigint, bigint][] = [];
    for (let i = 0; i < parallel && to >= floor; i++) {
      const from = to - LOG_WINDOW + 1n > floor ? to - LOG_WINDOW + 1n : floor;
      round.push([from, to]);
      to = from - 1n;
    }
    const parts = await Promise.all(round.map(([f, t]) => rangeSafe(fn, f, t)));
    for (const p of parts) out.push(...p);
    if (enough(out)) break;
  }
  return out;
}
