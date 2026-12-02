import { listId, newNonce, readList, titleError, WINNERS_MAX } from "@/lib/wicket/lists.ts";
import { listFail, listsEnv } from "@/lib/wicket/lists-env.ts";
import type { ListMeta } from "@/lib/wicket/list-types.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/lists {title, closes?, winners?} -> {meta, url}. Creating a list stores nothing: the
// list is its id. `since` is the current block, so reading entries starts there.

const recent = new Map<string, number[]>();
const PER_MINUTE = 10;
const MAX_OPEN_DAYS = 90;

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= PER_MINUTE) return listFail(429, "That's a lot of lists. Try again in a minute.", "slow-down");
  if (recent.size > 5_000) recent.clear();
  recent.set(ip, [...hits, now]);

  const body = (await req.json().catch(() => null)) as { title?: unknown; closes?: unknown; winners?: unknown } | null;
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const terr = titleError(title);
  if (terr) return listFail(400, terr, "bad-input");

  const closes = body?.closes === undefined || body?.closes === null || body?.closes === 0 ? 0 : Number(body.closes);
  const nowSec = Math.floor(now / 1000);
  if (!Number.isSafeInteger(closes) || closes < 0) return listFail(400, "The closing time isn't a valid time.", "bad-input");
  if (closes && closes <= nowSec + 60) return listFail(400, "Set the closing time at least a minute from now.", "bad-input");
  if (closes && closes > nowSec + MAX_OPEN_DAYS * 86_400) return listFail(400, `Lists can stay open for ${MAX_OPEN_DAYS} days at most.`, "bad-input");

  const winners = body?.winners === undefined || body?.winners === null ? 0 : Number(body.winners);
  if (!Number.isInteger(winners) || winners < 0 || winners > WINNERS_MAX) return listFail(400, `Pick between 0 and ${WINNERS_MAX} winners.`, "bad-input");
  if (winners > 0 && !closes) return listFail(400, "A draw needs a closing time.", "bad-input");

  const env = listsEnv();
  let since: number;
  try {
    since = await env.lc.head();
  } catch {
    return listFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
  const id = listId({ since, closes, winners, nonce: newNonce(), title });
  const meta = readList(id) as ListMeta;
  return Response.json({ meta, url: `${env.siteUrl}/l/${id}` }, { status: 201, headers: { "cache-control": "no-store" } });
}
