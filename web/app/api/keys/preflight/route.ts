import { isPass } from "@/lib/wicket/lists.ts";
import { cleanService, keyRoom } from "@/lib/wicket/keys.ts";
import { ipOf, keyFail, noStore } from "@/lib/wicket/keys-env.ts";
import { listsEnv, tooSoon } from "@/lib/wicket/lists-env.ts";
import { asLang, preflightCore } from "@/lib/wicket/seat.ts";
import { withoutWallet } from "@/lib/wicket/privacy.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/keys/preflight {who, service, pass} -> Preflight: would this wallet (or Agent ID name)
// be able to turn the key on? Simulates enter() without sending anything.

const last = new Map<string, number>();

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { who?: unknown; service?: unknown; pass?: unknown; lang?: unknown } | null;
  const who = typeof body?.who === "string" ? body.who.trim() : "";
  if (!who || who.length > 100) return keyFail(400, "Type an Agent ID name or a wallet address.", "bad-input");
  const service = cleanService(body?.service);
  if (!service || !isPass(body?.pass)) return keyFail(400, "Make a key first.", "bad-input");
  if (tooSoon(last, ipOf(req), 1_000)) return keyFail(429, "One check at a time. Try again in a second.", "slow-down");
  try {
    const out = await preflightCore(keyRoom(service), body.pass.toLowerCase() as `0x${string}`, who, listsEnv().chain, "key", asLang(body?.lang));
    return Response.json(withoutWallet(who, out), { headers: noStore });
  } catch (e) {
    console.error("key preflight", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}
