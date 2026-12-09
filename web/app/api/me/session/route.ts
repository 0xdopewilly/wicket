import { clearCookie, finishSignIn, makeSession, readSession, sessionCookie } from "@/lib/wicket/session.ts";
import { identity } from "@/lib/wicket/me.ts";
import { keyFail, noStore } from "@/lib/wicket/keys-env.ts";

// POST {token, signature}: check the agent's signature and start a session (cookie).
// GET: who is signed in. DELETE: sign out.

export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = process.env.WICKET_TAG_SECRET;
  if (!secret) return keyFail(503, "Sign-in isn't set up on this server.", "no-secret");
  const body = (await req.json().catch(() => null)) as { token?: unknown; signature?: unknown } | null;
  if (typeof body?.token !== "string" || typeof body?.signature !== "string") return keyFail(400, "Paste the signature your agent gave you.", "bad-input");
  const r = await finishSignIn(secret, body.token, body.signature);
  if (!r.ok) return keyFail(401, r.error, "bad-signature");
  const id = await identity(r.wallet).catch(() => ({ agentId: false, name: null }));
  if (!id.agentId) return keyFail(403, "This wallet no longer holds a working Agent ID.", "no-agent-id");
  return Response.json(
    { wallet: r.wallet, name: id.name ?? r.agentId },
    { headers: { ...noStore, "set-cookie": sessionCookie(makeSession(secret, r.wallet)) } },
  );
}

export async function GET(req: Request) {
  const secret = process.env.WICKET_TAG_SECRET;
  const wallet = secret ? readSession(secret, req.headers.get("cookie")) : null;
  return Response.json({ wallet }, { headers: noStore });
}

export async function DELETE() {
  return Response.json({ ok: true }, { headers: { ...noStore, "set-cookie": clearCookie } });
}
