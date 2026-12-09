import { publicView, readMe, resolveWho } from "@/lib/wicket/me.ts";
import { readSession } from "@/lib/wicket/session.ts";
import { ipOf, keyFail, noStore } from "@/lib/wicket/keys-env.ts";
import { tooSoon } from "@/lib/wicket/lists-env.ts";
import { typedName } from "@/lib/wicket/privacy.ts";

// GET /api/me?who=<name.ai | wallet>[&services=a,b] -> everything that holder has on Wicket, from
// BNB Chain. Public data only; nothing is stored.

export const runtime = "nodejs";
export const maxDuration = 30;

const pace = new Map<string, number>();

export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = process.env.WICKET_TAG_SECRET;
  const session = secret ? readSession(secret, req.headers.get("cookie")) : null;
  const who = (url.searchParams.get("who") ?? "").trim() || session || "";
  if (!who) return keyFail(400, "Type your Agent ID name (like ada.ai) or a wallet address.", "bad-input");
  if (tooSoon(pace, ipOf(req), 250)) return keyFail(429, "One moment, then try again.", "slow-down");
  const services = (url.searchParams.get("services") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  try {
    const r = await resolveWho(who);
    if ("error" in r) return keyFail(404, r.error, "not-found");
    const me = await readMe(r.wallet, services);
    // Seats and key detail only for the signed-in owner; everyone else gets the public summary.
    const owner = !!session && session.toLowerCase() === r.wallet.toLowerCase();
    // A name typed by someone else never comes back as a wallet address.
    const view = owner ? me : typedName(who) ? { ...publicView(me), wallet: "" } : publicView(me);
    return Response.json({ ...view, owner, signedIn: session }, { headers: noStore });
  } catch (e) {
    console.error("me", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer in time. Try again in a moment.", "chain-down");
  }
}
