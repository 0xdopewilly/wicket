import { readLink } from "@/lib/wicket/link.ts";
import { seatView, type SeatView } from "@/lib/wicket/seat.ts";
import { seatDeps, tagSecret } from "@/lib/wicket/seat-env.ts";
import type { ApiError } from "@/lib/wicket/seat-types.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/v/<token>: the member's seat, read live from BNB Chain. When the seat is valid the
// member is let in on the spot (unmuted, approved, or given the Discord role).

/** One chain read per link every 1.5 s at most; concurrent polls share the read in flight. */
const recent = new Map<string, { at: number; view: Promise<SeatView> }>();
const MIN_GAP_MS = 1_500;

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const secret = tagSecret();
  if (!secret) return fail(503, "Wicket isn't configured on this server.", "unavailable");
  const r = readLink(secret, token);
  if (!r.ok) {
    return r.error === "expired"
      ? fail(410, "This link has expired. Tap Verify again in your group for a fresh one.", "expired")
      : fail(400, "This verify link isn't valid. Tap Verify again in your group.", "bad-link");
  }
  let deps;
  try {
    deps = seatDeps(r.link.p);
  } catch {
    return fail(503, `Wicket's ${r.link.p === "t" ? "Telegram bot" : "Discord app"} isn't connected on this server.`, "unavailable");
  }

  const now = Date.now();
  let entry = recent.get(token);
  if (!entry || now - entry.at >= MIN_GAP_MS) {
    if (recent.size > 5_000) recent.clear();
    entry = { at: now, view: seatView(r.link, deps, token) };
    recent.set(token, entry);
  }
  try {
    return Response.json(await entry.view, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    recent.delete(token);
    console.error("seat view", e instanceof Error ? e.message : e);
    return fail(503, "BNB Chain didn't answer just now. Retrying.", "unavailable");
  }
}

function fail(status: number, error: string, code: ApiError["code"]) {
  return Response.json({ error, code } satisfies ApiError, { status, headers: { "cache-control": "no-store" } });
}
