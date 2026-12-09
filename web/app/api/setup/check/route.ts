import { randomBytes } from "node:crypto";
import { keccak256, toHex } from "viem";
import { packPass } from "@/lib/wicket/lists.ts";
import { listFail, listsEnv, tooSoon } from "@/lib/wicket/lists-env.ts";
import { asLang, preflightCore } from "@/lib/wicket/seat.ts";
import { withoutWallet } from "@/lib/wicket/privacy.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/setup/check {who} -> Preflight. "Is my agent ready for Wicket?" Simulates an entry into
// a fresh, random room, so the answer is about the wallet (its Agent ID, the call going through, gas),
// never about a list the person may already be on. Nothing is sent.

const last = new Map<string, number>();

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { who?: unknown; lang?: unknown } | null;
  const who = typeof body?.who === "string" ? body.who.trim() : "";
  if (!who || who.length > 100) return listFail(400, "Type an Agent ID name or a wallet address.", "bad-input");
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (tooSoon(last, ip, 1_000)) return listFail(429, "One check at a time. Try again in a second.", "slow-down");
  try {
    const room = keccak256(toHex(`wicket:setup-check:${toHex(randomBytes(16))}`));
    const out = await preflightCore(room, packPass(undefined), who, listsEnv().chain, "setup", asLang(body?.lang));
    return Response.json(withoutWallet(who, out), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("setup check", e instanceof Error ? e.message : e);
    return listFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}
