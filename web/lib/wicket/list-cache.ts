import { readList } from "./lists.ts";
import { listsEnv } from "./lists-env.ts";
import { buildList, type ListState } from "./list-view.ts";

// One chain read per list every few seconds, shared by the list view and the CSV export;
// concurrent requests share the read in flight.

const heavy = new Map<string, { at: number; state: Promise<ListState> }>();
const FRESH_MS = 5_000;

export function cachedList(id: string): Promise<ListState> | null {
  const meta = readList(id);
  if (!meta) return null;
  const now = Date.now();
  let hit = heavy.get(id);
  if (!hit || now - hit.at >= FRESH_MS) {
    if (heavy.size > 1_000) heavy.clear();
    hit = { at: now, state: buildList(meta, listsEnv()) };
    heavy.set(id, hit);
    hit.state.catch(() => heavy.delete(id));
  }
  return hit.state;
}

