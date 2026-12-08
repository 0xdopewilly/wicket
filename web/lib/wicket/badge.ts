import { createHmac, timingSafeEqual } from "node:crypto";

// Live badges: a small SVG anyone can put on a website, a README or a docs page, showing how many
// verified humans a community, list or API has, read from BNB Chain when the badge loads.
//
//   /badge/wicket/humans.svg       every Agent ID that has taken a Wicket seat
//   /badge/list/<list id>.svg      people on a Wicket List
//   /badge/key/<service>.svg       humans holding a live-or-past key seat for an API
//   /badge/tg/<token>.svg          a Telegram group (token from the bot's /wicket command)
//   /badge/dc/<token>.svg          a Discord server (token from /wicket)
//
// Group and server rooms are HMACs under the bot's secret, so their badges take a signed token:
// nobody can turn a chat id into a member count unless the bot handed out the badge.

export type BadgeKind = "wicket" | "list" | "key" | "tg" | "dc";

function sig(secret: string, body: string): string {
  const k = createHmac("sha256", secret).update("wicket:badge:v1").digest();
  return createHmac("sha256", k).update(body).digest().subarray(0, 9).toString("base64url");
}

/** A badge token for a Telegram chat ("t", numeric id, negative for groups) or Discord guild ("d"). */
export function badgeToken(secret: string, p: "t" | "d", id: string | number): string {
  const s = String(id);
  if (!/^-?\d{1,20}$/.test(s)) throw new Error("bad id");
  const body = `${p}${s.startsWith("-") ? "m" + s.slice(1) : s}`;
  return `${body}.${sig(secret, body)}`;
}

export function readBadgeToken(secret: string, token: string): { p: "t" | "d"; id: string } | null {
  const m = /^([td])(m?)(\d{1,20})\.([A-Za-z0-9_-]{12})$/.exec(token);
  if (!m) return null;
  const body = `${m[1]}${m[2]}${m[3]}`;
  const want = Buffer.from(sig(secret, body));
  const got = Buffer.from(m[4]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { p: m[1] as "t" | "d", id: `${m[2] ? "-" : ""}${m[3]}` };
}

export function badgeUrl(siteUrl: string, kind: BadgeKind, id: string): string {
  return `${siteUrl.replace(/\/$/, "")}/badge/${kind}/${id}.svg`;
}

// Rough per-character widths (px at 11px bold-ish sans), enough to size the two halves.
// The text is then pinned to that width with textLength, so it fits whatever font the viewer has.
const W: Record<string, number> = { " ": 3.6, ".": 3.6, ",": 3.6, i: 3.4, l: 3.4, j: 3.4, f: 4.4, t: 4.8, r: 5, I: 3.8, m: 11, w: 9.8, M: 11, W: 12 };
const textWidth = (s: string) => [...s].reduce((n, c) => n + (W[c] ?? (/[A-Z0-9]/.test(c) ? 7.9 : 7.1)), 0);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The badge: black "wicket" half with the yellow slot mark, yellow half with the live count. */
export function badgeSvg(count: number | null, unit: string): string {
  const value = count === null ? "offline" : `${count.toLocaleString("en-US")} ${unit}`;
  const lw = 74;
  const tw = Math.ceil(textWidth(value));
  const rw = tw + 22;
  const w = lw + rw;
  const title = esc(`Wicket: ${value}, one per Binance Agent ID, read from BNB Chain`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24" viewBox="0 0 ${w} 24" role="img" aria-label="${title}">
<title>${title}</title>
<clipPath id="r"><rect width="${w}" height="24" rx="6"/></clipPath>
<g clip-path="url(#r)">
<rect width="${lw}" height="24" fill="#000"/>
<rect x="${lw}" width="${rw}" height="24" fill="#fcd535"/>
</g>
<rect x="10" y="6" width="4" height="12" rx="1" fill="#fcd535"/>
<g font-family="'IBM Plex Sans','DejaVu Sans',Verdana,Geneva,sans-serif" font-size="11.5" font-weight="700">
<text x="20" y="16" fill="#fff" textLength="44" lengthAdjust="spacingAndGlyphs">wicket</text>
<text x="${lw + rw / 2}" y="16" fill="#000" text-anchor="middle" textLength="${tw}" lengthAdjust="spacingAndGlyphs">${esc(value)}</text>
</g>
</svg>`;
}
