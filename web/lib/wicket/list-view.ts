import type { Hex } from "viem";
import type { Chain } from "./chain.ts";
import type { ListChain } from "./list-chain.ts";
import type { DrawWinner, ListDraw, ListEntry, ListMeta, ListView, MyEntry } from "./list-types.ts";
import { asSeatLog, sameRoom, scanFloor, type History } from "./history.ts";
import { scanBack } from "./logs.ts";
import { drawSeed, drawWinners, findCloseBlock, foldSeats, passLabel, type Seat, type SeatLog } from "./lists.ts";

// Builds a list's public view from BNB Chain: the room's events (scanned once per instance, then
// only new blocks), the seats standing now, whether each still passes the Agent ID check, names,
// times, and, once the list has closed, the draw.

export type ListDeps = {
  chain: Pick<Chain, "checkMany" | "seats" | "status" | "handleOf">;
  lc: ListChain;
  now?: () => number;
  /** room -> events read so far. */
  logs?: Map<string, { upTo: number; logs: SeatLog[] }>;
  /** block number -> timestamp. Blocks don't change, so this never expires. */
  times?: Map<number, number>;
  /** holder -> Agent ID name. */
  names?: Map<string, { name: string; until: number }>;
  /** room -> finished draw. */
  draws?: Map<string, ListDraw & { status: "done" }>;
  /** room -> first block after the closing time. */
  closeAt?: Map<string, number>;
  /** Events too old for public endpoints to still serve (see history.ts). */
  history?: () => Promise<History>;
};

export type Standing = Seat & { valid: boolean; name?: string; label?: string; time: number };
export type ListState = { view: ListView; standing: Standing[]; logs: SeatLog[]; poolPasses: Set<string> | null };

export const ENTRIES_MAX = 200;
const NAME_MS = 10 * 60_000;
const TIME_FETCH_CAP = 300;
/** Blocks after the close before a draw is cached for good (BNB Chain finalises in a few blocks). */
const FINAL = 30;
const ZERO = "0x0000000000000000000000000000000000000000";

export async function roomLogs(meta: ListMeta, head: number, d: ListDeps): Promise<SeatLog[]> {
  const read = (from: bigint, to: bigint) => d.lc.logs(meta.room, Number(from), Number(to));
  const hit = d.logs?.get(meta.room);
  let logs: SeatLog[];
  if (hit && head <= hit.upTo) return hit.logs;
  if (hit) {
    const fresh = await scanBack(read, BigInt(head), BigInt(hit.upTo + 1));
    logs = dedupe([...hit.logs, ...fresh]);
  } else if (d.history) {
    // Old events come from the history file; only the blocks after it are scanned.
    const h = await d.history();
    const past = h.events.filter((e) => sameRoom(e.room, meta.room) && e.block >= meta.since);
    for (const e of past) d.times?.set(e.block, e.time);
    const floor = scanFloor(meta.since, head, h);
    const fresh = floor <= head ? await scanBack(read, BigInt(head), BigInt(floor)) : [];
    logs = dedupe([...past.map(asSeatLog), ...fresh]);
  } else {
    logs = dedupe(await scanBack(read, BigInt(head), BigInt(meta.since)));
  }
  if (d.logs) {
    if (d.logs.size > 500) d.logs.clear();
    d.logs.set(meta.room, { upTo: head, logs });
  }
  return logs;
}

function dedupe(logs: SeatLog[]): SeatLog[] {
  const seen = new Set<string>();
  return logs
    .filter((l) => {
      const k = `${l.tx}:${l.logIndex}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
}

async function namesFor(holders: `0x${string}`[], d: ListDeps, now: number): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const need: `0x${string}`[] = [];
  for (const h of new Set(holders.map((x) => x.toLowerCase()))) {
    const hit = d.names?.get(h);
    if (hit && hit.until > now) out.set(h, hit.name);
    else need.push(h as `0x${string}`);
  }
  if (need.length) {
    const got = await d.lc.names(need).catch(() => need.map(() => ""));
    need.forEach((h, i) => {
      out.set(h, got[i]);
      if (d.names) {
        if (d.names.size > 20_000) d.names.clear();
        d.names.set(h, { name: got[i], until: now + NAME_MS });
      }
    });
  }
  return out;
}

async function blockTime(n: number, d: ListDeps): Promise<number> {
  const hit = d.times?.get(n);
  if (hit !== undefined) return hit;
  const { time } = await d.lc.block(n);
  d.times?.set(n, time);
  return time;
}

/** Exact times for up to TIME_FETCH_CAP new blocks per call; the rest are interpolated until fetched. */
async function timesFor(blocks: number[], anchors: [number, number], d: ListDeps): Promise<Map<number, number>> {
  const uniq = [...new Set(blocks)].sort((a, b) => b - a);
  const out = new Map<number, number>();
  const todo = uniq.filter((n) => d.times?.get(n) === undefined).slice(0, TIME_FETCH_CAP);
  for (let i = 0; i < todo.length; i += 12) {
    await Promise.all(todo.slice(i, i + 12).map((n) => blockTime(n, d).catch(() => undefined)));
  }
  const [a, b] = anchors;
  const [ta, tb] = await Promise.all([blockTime(a, d), blockTime(b, d)]);
  for (const n of uniq) {
    const t = d.times?.get(n);
    out.set(n, t ?? Math.round(ta + ((n - a) * (tb - ta)) / Math.max(1, b - a)));
  }
  return out;
}

async function draw(meta: ListMeta, head: number, logs: SeatLog[], d: ListDeps, now: number): Promise<{ draw: ListDraw; pool: Seat[] | null }> {
  if (now / 1000 <= meta.closes) return { draw: { status: "pending", closes: meta.closes }, pool: null };
  const cached = d.draws?.get(meta.room);
  const closeBlock = cached?.closeBlock ?? d.closeAt?.get(meta.room) ?? (await closeBlockOf(meta, head, d));
  if (closeBlock === null) return { draw: { status: "pending", closes: meta.closes }, pool: null };
  d.closeAt?.set(meta.room, closeBlock);
  const pool = foldSeats(logs, closeBlock);
  if (cached) return { draw: cached, pool };

  const { hash: seedHash } = await d.lc.block(closeBlock);
  const picked = drawWinners(pool, seedHash, meta.room, meta.winners);
  const names = await namesFor(
    picked.map((p) => p.holder),
    d,
    now,
  );
  const winners: DrawWinner[] = picked.map((p, i) => {
    const w: DrawWinner = { rank: i + 1, holder: p.holder, pass: p.pass, block: p.block, tx: p.tx };
    const name = names.get(p.holder.toLowerCase());
    if (name) w.name = name;
    const label = passLabel(p.pass);
    if (label) w.label = label;
    return w;
  });
  const done = { status: "done" as const, closeBlock, seedHash, seed: drawSeed(seedHash, meta.room), pool: pool.length, winners };
  if (d.draws && head - closeBlock >= FINAL) d.draws.set(meta.room, done);
  return { draw: done, pool };
}

/** BNB Chain makes a block about every 0.45 s: guess the close block, then search a narrow bracket. */
async function closeBlockOf(meta: ListMeta, head: number, d: ListDeps): Promise<number | null> {
  const time = (n: number) => blockTime(n, d);
  const t0 = await time(meta.since);
  const guess = meta.since + Math.round((meta.closes - t0) / 0.45);
  const lo = Math.max(meta.since, guess - 4_000);
  const hi = Math.min(head, guess + 4_000);
  if (lo < hi && (await time(lo)) <= meta.closes && (await time(hi)) > meta.closes) return findCloseBlock(meta.closes, lo, hi, time);
  return findCloseBlock(meta.closes, meta.since, head, time);
}

/** Everything about a list except the viewer's own entry. */
export async function buildList(meta: ListMeta, d: ListDeps): Promise<ListState> {
  const now = (d.now ?? Date.now)();
  const head = await d.lc.head();
  const [logs, seats] = await Promise.all([roomLogs(meta, head, d), d.chain.seats(meta.room)]);
  const current = foldSeats(logs);
  const [valid, names, times] = await Promise.all([
    current.length ? d.chain.checkMany(meta.room, current.map((s) => s.pass)) : Promise.resolve([] as boolean[]),
    namesFor(
      current.map((s) => s.holder),
      d,
      now,
    ),
    current.length ? timesFor(current.map((s) => s.block), [meta.since, head], d) : Promise.resolve(new Map<number, number>()),
  ]);
  const standing: Standing[] = current.map((s, i) => {
    const st: Standing = { ...s, valid: valid[i] ?? false, time: times.get(s.block) ?? 0 };
    const name = names.get(s.holder.toLowerCase());
    if (name) st.name = name;
    const label = passLabel(s.pass);
    if (label) st.label = label;
    return st;
  });

  const newest = [...standing].reverse();
  const entries: ListEntry[] = newest.slice(0, ENTRIES_MAX).map((s) => {
    const e: ListEntry = { holder: s.holder, pass: s.pass, block: s.block, time: s.time, tx: s.tx, valid: s.valid };
    if (s.name) e.name = s.name;
    if (s.label) e.label = s.label;
    return e;
  });
  const view: ListView = {
    meta,
    head,
    seats: Number(seats),
    entries,
    total: standing.length,
    closed: meta.closes > 0 && now / 1000 > meta.closes,
  };
  let poolPasses: Set<string> | null = null;
  if (meta.winners > 0) {
    const r = await draw(meta, head, logs, d, now);
    view.draw = r.draw;
    if (r.pool) poolPasses = new Set(r.pool.map((p) => p.pass.toLowerCase()));
  }
  return { view, standing, logs, poolPasses };
}

/** The viewer's entry for the pass their ticket made. `who` (their wallet), when known, tells "mine" from "someone else's". */
export async function mineOf(state: ListState, pass: Hex, who: `0x${string}` | undefined, d: ListDeps): Promise<MyEntry> {
  const st = await d.chain.status(state.view.meta.room, pass);
  const out: MyEntry = { pass, state: "open" };
  if (st.holder === ZERO) return out;
  out.holder = st.holder;
  if (!st.valid) out.state = "stale";
  else out.state = who && who.toLowerCase() !== st.holder.toLowerCase() ? "taken" : "seated";
  const entered = [...state.logs].reverse().find((l) => l.name === "Entered" && l.pass.toLowerCase() === pass.toLowerCase());
  if (entered) {
    out.tx = entered.tx;
    out.block = entered.block;
  }
  const name = state.standing.find((s) => s.pass.toLowerCase() === pass.toLowerCase())?.name ?? (await d.chain.handleOf(st.holder).catch(() => ""));
  if (name) out.name = name;
  return out;
}

/** All current entries as CSV, oldest first. */
export function listCsv(state: ListState): string {
  const rows = [["holder", "agent_id", "label", "block", "time_utc", "tx", "valid", "in_draw_pool"]];
  for (const s of state.standing) {
    rows.push([
      s.holder,
      s.name ? `${s.name}.ai` : "",
      s.label ?? "",
      String(s.block),
      s.time ? new Date(s.time * 1000).toISOString() : "",
      s.tx,
      s.valid ? "yes" : "no",
      state.poolPasses ? (state.poolPasses.has(s.pass.toLowerCase()) ? "yes" : "no") : "",
    ]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

function cell(v: string): string {
  // Spreadsheets run cells that start with these as formulas.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
