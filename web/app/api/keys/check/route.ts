import { keyFromHeader, parseKey } from "@/lib/wicket/keys.ts";
import { ipOf, keyFail, keyStatus, noStore } from "@/lib/wicket/keys-env.ts";
import { tooSoon } from "@/lib/wicket/lists-env.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/keys/check {key}  (or GET with "Authorization: Bearer wk_...") -> KeyStatus:
// live / pending / revoked / lost, plus the holder and their Agent ID name once seated.
// The key goes in the body or a header, never the URL, so it stays out of logs.

const last = new Map<string, number>();

async function answer(req: Request, key: string | null) {
  if (!key || !parseKey(key)) return keyFail(400, "That isn't a Wicket key. Keys look like wk_<service>_<32 hex characters>.", "bad-input");
  if (tooSoon(last, ipOf(req), 400)) return keyFail(429, "One check at a time. Try again in a second.", "slow-down");
  try {
    return Response.json(await keyStatus(key), { headers: noStore });
  } catch (e) {
    console.error("key check", e instanceof Error ? e.message : e);
    return keyFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { key?: unknown } | null;
  return answer(req, typeof body?.key === "string" ? body.key.trim() : keyFromHeader(req.headers.get("authorization")));
}

export async function GET(req: Request) {
  return answer(req, keyFromHeader(req.headers.get("authorization")));
}
