import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { recoverTypedDataAddress, type Hex } from "viem";

// Sign in with Agent ID. The site hands out an EIP-712 message; the holder's own agent signs it with
// their Agentic Wallet (no transaction, no gas); the site checks the signature recovers to the
// wallet that holds the Agent ID and sets a signed session cookie. Stateless: the challenge and the
// session are both HMAC-signed tokens, so nothing is stored.

export const SESSION_COOKIE = "wicket_session";
export const SESSION_DAYS = 30;
const CHALLENGE_TTL_S = 15 * 60;
export const STATEMENT = "Sign in to Wicket (getwicket.vercel.app) with my Agent ID. This is not a transaction and costs nothing.";

export const SIGN_IN_TYPES = {
  SignIn: [
    { name: "statement", type: "string" },
    { name: "agentId", type: "string" },
    { name: "wallet", type: "address" },
    { name: "nonce", type: "string" },
    { name: "issuedAt", type: "string" },
  ],
} as const;
export const SIGN_IN_DOMAIN = { name: "Wicket", version: "1", chainId: 56 } as const;

type ChallengeBody = { w: string; a: string; n: string; t: number };

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");
const sign = (secret: string, kind: string, body: string) =>
  createHmac("sha256", secret).update(`wicket:${kind}:v1:${body}`).digest("base64url").slice(0, 32);

function check(secret: string, kind: string, token: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const got = Buffer.from(token.slice(dot + 1));
  const want = Buffer.from(sign(secret, kind, body));
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  return body;
}

export function signInMessage(c: { wallet: string; agentId: string; nonce: string; issuedAt: number }) {
  return {
    statement: STATEMENT,
    agentId: c.agentId,
    wallet: c.wallet as `0x${string}`,
    nonce: c.nonce,
    issuedAt: new Date(c.issuedAt * 1000).toISOString(),
  };
}

/** A fresh challenge for one wallet + Agent ID name. */
export function makeChallenge(secret: string, wallet: string, agentId: string, now = Math.floor(Date.now() / 1000)) {
  const body: ChallengeBody = { w: wallet, a: agentId, n: randomBytes(12).toString("hex"), t: now };
  const enc = b64(JSON.stringify(body));
  const token = `${enc}.${sign(secret, "signin", enc)}`;
  const message = signInMessage({ wallet, agentId, nonce: body.n, issuedAt: now });
  const typedData = { domain: SIGN_IN_DOMAIN, types: { EIP712Domain: DOMAIN_FIELDS, ...SIGN_IN_TYPES }, primaryType: "SignIn" as const, message };
  return { token, typedData };
}

const DOMAIN_FIELDS = [
  { name: "name", type: "string" },
  { name: "version", type: "string" },
  { name: "chainId", type: "uint256" },
] as const;

/** The holder pastes what their agent returned: a 65-byte signature, or the 64-byte r||s on its own. */
export function signatureCandidates(raw: string): Hex[] {
  const hex = raw.trim().replace(/^0x/i, "").toLowerCase();
  if (/^[0-9a-f]{130}$/.test(hex)) {
    const v = parseInt(hex.slice(128), 16);
    const rs = hex.slice(0, 128);
    // agents report v as 0/1 or 27/28; try what was given first, then the other parity
    const given = v < 27 ? v + 27 : v;
    return [`0x${rs}${given.toString(16)}`, `0x${rs}${(given === 27 ? 28 : 27).toString(16)}`] as Hex[];
  }
  if (/^[0-9a-f]{128}$/.test(hex)) return [`0x${hex}1b`, `0x${hex}1c`] as Hex[];
  return [];
}

export type SignInResult = { ok: true; wallet: `0x${string}`; agentId: string } | { ok: false; error: string };

/** Check a signed challenge. Expiry and the HMAC first, then the signature must recover to the wallet. */
export async function finishSignIn(secret: string, token: string, signature: string, now = Math.floor(Date.now() / 1000)): Promise<SignInResult> {
  const body = check(secret, "signin", token);
  if (!body) return { ok: false, error: "That sign-in message isn't one Wicket made. Start again." };
  const c = JSON.parse(unb64(body)) as ChallengeBody;
  if (now - c.t > CHALLENGE_TTL_S) return { ok: false, error: "That sign-in message expired. Start again." };
  const sigs = signatureCandidates(signature);
  if (!sigs.length) return { ok: false, error: "That doesn't look like a signature. Paste the 0x… your agent showed you." };
  const message = signInMessage({ wallet: c.w, agentId: c.a, nonce: c.n, issuedAt: c.t });
  for (const sig of sigs) {
    try {
      const who = await recoverTypedDataAddress({ domain: SIGN_IN_DOMAIN, types: SIGN_IN_TYPES, primaryType: "SignIn", message, signature: sig });
      if (who.toLowerCase() === c.w.toLowerCase()) return { ok: true, wallet: c.w as `0x${string}`, agentId: c.a };
    } catch {
      // try the next parity
    }
  }
  return { ok: false, error: `That signature wasn't made by ${c.a}'s wallet. Sign with the agent that holds ${c.a}.` };
}

export function makeSession(secret: string, wallet: string, now = Math.floor(Date.now() / 1000)): string {
  const enc = b64(JSON.stringify({ w: wallet.toLowerCase(), e: now + SESSION_DAYS * 86400 }));
  return `${enc}.${sign(secret, "session", enc)}`;
}

/** The signed-in wallet from a session cookie, or null. */
export function readSession(secret: string, cookieHeader: string | null, now = Math.floor(Date.now() / 1000)): `0x${string}` | null {
  const m = (cookieHeader ?? "").match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!m) return null;
  const body = check(secret, "session", decodeURIComponent(m[1]));
  if (!body) return null;
  try {
    const s = JSON.parse(unb64(body)) as { w: string; e: number };
    return s.e > now && /^0x[0-9a-f]{40}$/.test(s.w) ? (s.w as `0x${string}`) : null;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}
export const clearCookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
