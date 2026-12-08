import type { Hex } from "viem";
import bundled from "./history.json" with { type: "json" };
import type { SeatLog } from "./lists.ts";

// Every Entered/Left event the contract has emitted, kept in the repo (history.json) by
// scripts/history-sync.mjs. Run it at least once a day; a push updates the site without a redeploy.
//
// Public BNB Chain endpoints keep event logs for about a day: publicnode answers an empty list for older
// blocks and the others refuse. So reads take old events from this file and scan only the blocks after
// it. The file is only a record of what happened: every seat in it is re-checked against the contract's
// live state (checkMany / status) before it is shown, exactly like a seat found by a scan.

export type HistoryEvent = {
  name: "Entered" | "Left";
  room: Hex;
  holder: `0x${string}`;
  pass: Hex;
  block: number;
  logIndex: number;
  tx: Hex;
  time: number;
};
export type History = { upTo: number; events: HistoryEvent[] };

/** The copy on GitHub, which the sync script keeps current between deploys. */
export const HISTORY_URL =
  process.env.WICKET_HISTORY_URL ?? "https://raw.githubusercontent.com/0xdopewilly/wicket/main/web/lib/wicket/history.json";
/** How far back a live scan may go: public endpoints keep logs for about 170k blocks, a little under a day. */
export const LOG_SPAN = 200_000;
const TTL_MS = 120_000;

export const BUNDLED: History = bundled as unknown as History;

let cache: { at: number; h: History } | null = null;

/** The bundled file merged with the newer copy on GitHub (when it answers in time). */
export async function loadHistory(): Promise<History> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.h;
  let h = BUNDLED;
  try {
    const r = await fetch(HISTORY_URL, { signal: AbortSignal.timeout(4_000), cache: "no-store" });
    if (r.ok) {
      const remote = (await r.json()) as History;
      if (typeof remote?.upTo === "number" && Array.isArray(remote.events)) h = mergeHistory(BUNDLED, remote);
    }
  } catch {
    // GitHub slow or down: the bundled copy still covers everything up to the last deploy
  }
  cache = { at: Date.now(), h };
  return h;
}

export function mergeHistory(a: History, b: History): History {
  const seen = new Set<string>();
  const events: HistoryEvent[] = [];
  for (const e of [...a.events, ...b.events]) {
    const k = `${e.tx.toLowerCase()}:${e.logIndex}`;
    if (seen.has(k)) continue;
    seen.add(k);
    events.push(e);
  }
  return { upTo: Math.max(a.upTo, b.upTo), events };
}

/** Where a live log scan starts: after the history, not before `since`, and never further back than endpoints keep. */
export function scanFloor(since: number, head: number, h: History): number {
  return Math.max(since, h.upTo + 1, head - LOG_SPAN);
}

export const sameRoom = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function asSeatLog(e: HistoryEvent): SeatLog {
  return { name: e.name, block: e.block, logIndex: e.logIndex, tx: e.tx, holder: e.holder, pass: e.pass };
}
