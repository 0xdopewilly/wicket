import { createHmac, timingSafeEqual } from "node:crypto";

// Signed per-member links to the live verify page: ${siteUrl}/v/<token>.
//
// A token names one platform account in one community (and, for Telegram, the gate message to
// update), and is signed with a key derived from the tag secret, so nobody can mint a link for
// someone else's account. Holding a link only lets you read that account's seat and ask Wicket to
// let it in if the seat is already valid on BNB Chain: the same thing "Check my seat" does.
//
// Format: <p><chat>.<user>.<msg>.<exp>.<sig>
//   p    "t" Telegram or "d" Discord
//   chat "m"/"p" (minus/plus) + base-36 id; Discord snowflakes are 64-bit, so ids go through BigInt
//   user base-36 id;  msg base-36 message id or empty;  exp base-36 unix seconds
//   sig  first 12 bytes of HMAC-SHA256(key, "wicket:link:v1:" + everything before it), base64url

export type LinkPlatform = "t" | "d";
export type Link = { p: LinkPlatform; chat: string; user: string; msg?: number; exp: number };
export type LinkResult = { ok: true; link: Link; token: string } | { ok: false; error: "bad" | "expired" };

export const LINK_TTL_SEC = 7 * 24 * 3600;

const RE = /^([td])([mp])([0-9a-z]{1,14})\.([0-9a-z]{1,14})\.([0-9a-z]{0,10})\.([0-9a-z]{1,10})\.([A-Za-z0-9_-]{16})$/;

function key(tagSecret: string): Buffer {
  return createHmac("sha256", tagSecret).update("wicket:link:v1").digest();
}

function sign(tagSecret: string, body: string): string {
  return createHmac("sha256", key(tagSecret)).update(`wicket:link:v1:${body}`).digest().subarray(0, 12).toString("base64url");
}

function id(s: string): bigint {
  if (!/^-?\d{1,20}$/.test(s)) throw new Error(`bad id ${s}`);
  return BigInt(s);
}

export function makeLink(
  tagSecret: string,
  l: { p: LinkPlatform; chat: string | number; user: string | number; msg?: number; ttlSec?: number; nowSec?: number },
): string {
  const chat = id(String(l.chat));
  const user = id(String(l.user));
  if (user < 0n) throw new Error("bad user id");
  const exp = (l.nowSec ?? Math.floor(Date.now() / 1000)) + (l.ttlSec ?? LINK_TTL_SEC);
  const body =
    `${l.p}${chat < 0n ? "m" : "p"}${(chat < 0n ? -chat : chat).toString(36)}` +
    `.${user.toString(36)}.${l.msg ? l.msg.toString(36) : ""}.${exp.toString(36)}`;
  return `${body}.${sign(tagSecret, body)}`;
}

export function readLink(tagSecret: string, token: string, nowSec = Math.floor(Date.now() / 1000)): LinkResult {
  const m = RE.exec(token);
  if (!m) return { ok: false, error: "bad" };
  const body = token.slice(0, token.lastIndexOf("."));
  const want = Buffer.from(sign(tagSecret, body));
  const got = Buffer.from(m[7]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, error: "bad" };
  const chatAbs = b36(m[3]);
  const exp = parseInt(m[6], 36);
  if (!Number.isSafeInteger(exp)) return { ok: false, error: "bad" };
  if (exp < nowSec) return { ok: false, error: "expired" };
  const link: Link = {
    p: m[1] as LinkPlatform,
    chat: (m[2] === "m" ? -chatAbs : chatAbs).toString(),
    user: b36(m[4]).toString(),
    exp,
  };
  if (m[5]) link.msg = parseInt(m[5], 36);
  return { ok: true, link, token };
}

export function linkUrl(siteUrl: string, token: string): string {
  return `${siteUrl.replace(/\/$/, "")}/v/${token}`;
}

function b36(s: string): bigint {
  let n = 0n;
  for (const c of s) n = n * 36n + BigInt(parseInt(c, 36));
  return n;
}
