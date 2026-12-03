import { readLink } from "@/lib/wicket/link.ts";
import { asLang, preflight } from "@/lib/wicket/seat.ts";
import { seatDeps, tagSecret } from "@/lib/wicket/seat-env.ts";
import type { ApiError } from "@/lib/wicket/seat-types.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/v/<token>/check {who}: will this wallet's (or Agent ID name's) transaction work?
// Resolves the name, checks the Agent ID, the one-seat rule and gas, and simulates enter().

const last = new Map<string, number>();
const MIN_GAP_MS = 1_000;

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const secret = tagSecret();
  if (!secret) return fail(503, "Wicket isn't configured on this server.", "unavailable");
  const r = readLink(secret, token);
  if (!r.ok) {
    return r.error === "expired"
      ? fail(410, "This link has expired. Tap Verify again in your group for a fresh one.", "expired")
      : fail(400, "This verify link isn't valid. Tap Verify again in your group.", "bad-link");
  }
  const body = (await req.json().catch(() => null)) as { who?: unknown; lang?: unknown } | null;
  const who = typeof body?.who === "string" ? body.who.trim() : "";
  if (!who || who.length > 100) return fail(400, "Type an Agent ID name or a wallet address.", "bad-input");

  const now = Date.now();
  if (now - (last.get(token) ?? 0) < MIN_GAP_MS) return fail(429, "One check at a time. Try again in a second.", "slow-down");
  if (last.size > 5_000) last.clear();
  last.set(token, now);

  let deps;
  try {
    deps = seatDeps(r.link.p);
  } catch {
    return fail(503, `Wicket's ${r.link.p === "t" ? "Telegram bot" : "Discord app"} isn't connected on this server.`, "unavailable");
  }
  try {
    return Response.json(await preflight(r.link, who, deps, asLang(body?.lang)), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("preflight", e instanceof Error ? e.message : e);
    return fail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}

function fail(status: number, error: string, code: ApiError["code"]) {
  return Response.json({ error, code } satisfies ApiError, { status, headers: { "cache-control": "no-store" } });
}
