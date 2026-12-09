import { eligibility } from "@/lib/wicket/humans.ts";
import { ipOf, keyFail, noStore } from "@/lib/wicket/keys-env.ts";
import { tooSoon } from "@/lib/wicket/lists-env.ts";
import { withoutWallet } from "@/lib/wicket/privacy.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/humans/check {who} -> can this wallet or Agent ID name mint a Founding Human badge?

const last = new Map<string, number>();

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { who?: unknown } | null;
  const who = typeof body?.who === "string" ? body.who.trim() : "";
  if (!who || who.length > 100) return keyFail(400, "Type an Agent ID name or a wallet address.", "bad-input");
  if (tooSoon(last, ipOf(req), 800)) return keyFail(429, "One check at a time. Try again in a second.", "slow-down");
  try {
    return Response.json(withoutWallet(who, await eligibility(who)), { headers: noStore });
  } catch (e) {
    console.error("humans check", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}
