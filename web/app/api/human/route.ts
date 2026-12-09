import { DEMO_SERVICE, keyFromHeader, parseKey } from "@/lib/wicket/keys.ts";
import { keyFail, keyStatus, noStore, spend, wicketOf } from "@/lib/wicket/keys-env.ts";
import { listsEnv } from "@/lib/wicket/lists-env.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/human?who=<name.ai | 0x wallet>  with  Authorization: Bearer wk_human-check_...
//
// The Human Check API: is this wallet one unique human? It answers from BNB Chain (Agent ID
// registry + Wicket), and it is itself behind Wicket Keys: one key per human, and the quota
// counts the human behind the key, so swapping keys doesn't buy more calls.

const LIMIT = 30;
const WINDOW_MS = 60_000;
const book = new Map<string, number[]>();
const SITE = "https://getwicket.vercel.app";
const ZERO = /^0x0{40}$/i;

export async function GET(req: Request) {
  const key = keyFromHeader(req.headers.get("authorization"));
  const help = { get: `${SITE}/keys`, agents: `${SITE}/api/keys/new?service=${DEMO_SERVICE}` };
  if (!key) return keyFail(401, "This API needs a Wicket key: Authorization: Bearer wk_human-check_...", "no-key", help);
  if (parseKey(key)?.service !== DEMO_SERVICE) return keyFail(401, `This key is for another API. Make one for ${DEMO_SERVICE}.`, "wrong-service", help);

  const input = (new URL(req.url).searchParams.get("who") ?? "").trim();
  const name = input.toLowerCase().replace(/\.ai$/, "");
  const isWallet = /^0x[0-9a-fA-F]{40}$/.test(input);
  if (!isWallet && !/^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u.test(name)) {
    return keyFail(400, "Pass ?who= an Agent ID name (ada.ai) or a wallet address.", "bad-input");
  }

  try {
    const caller = await keyStatus(key);
    if (!caller || caller.state !== "live" || !caller.holder) {
      const why = {
        pending: "This key isn't on yet. Your agent turns it on with one call to Wicket.",
        revoked: "This key was turned off by its owner.",
        lost: "The wallet behind this key no longer holds an Agent ID.",
        live: "",
      }[caller?.state ?? "pending"];
      return keyFail(403, why, `key-${caller?.state ?? "pending"}`, help);
    }
    const left = spend(book, caller.holder, LIMIT, WINDOW_MS);
    if (left < 0) return keyFail(429, `${LIMIT} calls a minute per human. Swapping keys doesn't reset it: the limit follows the person.`, "per-human-limit");

    const { chain } = listsEnv();
    const wallet = isWallet ? (input as `0x${string}`) : await chain.ownerOfHandle(name);
    if (ZERO.test(wallet)) {
      return Response.json(
        { who: input, wallet: null, name: null, agentId: false, human: false, note: `No Agent ID is called ${name}.ai.`, caller: who(caller, left) },
        { headers: noStore },
      );
    }
    const [agentId, handle, w] = await Promise.all([chain.isAgent(wallet), chain.handleOf(wallet), wicketOf(wallet)]);
    return Response.json(
      {
        who: input,
        // only echoed when the caller sent the wallet itself: a name never becomes a wallet here
        ...(isWallet ? { wallet } : {}),
        name: handle ? `${handle}.ai` : null,
        agentId,
        human: agentId,
        wicket: { everSeated: w.seen, seatsNow: w.rooms },
        note: agentId
          ? "Holds a Binance Agent ID whose name resolves back to it: one per Binance user, not transferable."
          : "No valid Agent ID on this wallet.",
        caller: who(caller, left),
      },
      { headers: noStore },
    );
  } catch (e) {
    console.error("human check", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}

function who(c: { holder?: string; handle?: string }, left: number) {
  return { human: c.holder, name: c.handle ? `${c.handle}.ai` : null, callsLeftThisMinute: left };
}
