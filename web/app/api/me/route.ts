import { readMe, resolveWho } from "@/lib/wicket/me.ts";
import { ipOf, keyFail, noStore } from "@/lib/wicket/keys-env.ts";
import { tooSoon } from "@/lib/wicket/lists-env.ts";

// GET /api/me?who=<name.ai | wallet>[&services=a,b] -> everything that holder has on Wicket, from
// BNB Chain. Public data only; nothing is stored.

export const runtime = "nodejs";
export const maxDuration = 30;

const pace = new Map<string, number>();

export async function GET(req: Request) {
  const url = new URL(req.url);
  const who = (url.searchParams.get("who") ?? "").trim();
  if (!who) return keyFail(400, "Type your Agent ID name (like ada.ai) or a wallet address.", "bad-input");
  if (tooSoon(pace, ipOf(req), 250)) return keyFail(429, "One moment, then try again.", "slow-down");
  const services = (url.searchParams.get("services") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  try {
    const r = await resolveWho(who);
    if ("error" in r) return keyFail(404, r.error, "not-found");
    return Response.json(await readMe(r.wallet, services), { headers: noStore });
  } catch (e) {
    console.error("me", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer in time. Try again in a moment.", "chain-down");
  }
}
