import { identity, resolveWho } from "@/lib/wicket/me.ts";
import { makeChallenge } from "@/lib/wicket/session.ts";
import { ipOf, keyFail, noStore } from "@/lib/wicket/keys-env.ts";
import { tooSoon } from "@/lib/wicket/lists-env.ts";

// POST /api/me/signin {who} -> a sign-in message for the holder's agent to sign (EIP-712, no gas).

export const runtime = "nodejs";

const pace = new Map<string, number>();

export async function POST(req: Request) {
  const secret = process.env.WICKET_TAG_SECRET;
  if (!secret) return keyFail(503, "Sign-in isn't set up on this server.", "no-secret");
  const body = (await req.json().catch(() => null)) as { who?: unknown } | null;
  const who = typeof body?.who === "string" ? body.who.trim() : "";
  if (!who) return keyFail(400, "Type your Agent ID name (like ada.ai).", "bad-input");
  if (tooSoon(pace, ipOf(req), 500)) return keyFail(429, "One moment, then try again.", "slow-down");
  try {
    const r = await resolveWho(who);
    if ("error" in r) return keyFail(404, r.error, "not-found");
    const id = await identity(r.wallet);
    if (!id.agentId || !id.name) return keyFail(403, "This wallet doesn't hold a working Agent ID, so it can't sign in.", "no-agent-id");
    const { token, typedData } = makeChallenge(secret, r.wallet, id.name);
    const rpc = JSON.stringify({ method: "eth_signTypedData_v4", params: [r.wallet, JSON.stringify(typedData)] });
    const prompt = [
      "Use my Binance Agentic Wallet to sign this EIP-712 message on BNB Chain (binanceChainId 56, signType EIP712).",
      `It signs me in to Wicket as ${id.name}. It is not a transaction and costs nothing.`,
      "Preview it and show me first. After I confirm, show me the full signature.",
      `message: ${rpc}`,
    ].join("\n");
    return Response.json({ token, wallet: r.wallet, name: id.name, typedData, message: rpc, prompt }, { headers: noStore });
  } catch (e) {
    console.error("signin", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer in time. Try again in a moment.", "chain-down");
  }
}
