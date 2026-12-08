import { badgeSvg, readBadgeToken, type BadgeKind } from "@/lib/wicket/badge.ts";
import { keyRoom, isService } from "@/lib/wicket/keys.ts";
import { listsEnv } from "@/lib/wicket/lists-env.ts";
import { readList } from "@/lib/wicket/lists.ts";
import { discordRoomTag, roomTag } from "@/lib/wicket/tags.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /badge/<kind>/<id>.svg -> a live SVG badge (see lib/wicket/badge.ts). Cached for a minute.

const UNIT: Record<BadgeKind, string> = { wicket: "verified humans", list: "humans on the list", key: "humans with keys", tg: "verified humans", dc: "verified humans" };

function svg(body: string, ok = true) {
  return new Response(body, {
    status: ok ? 200 : 404,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": ok ? "public, max-age=60, s-maxage=60, stale-while-revalidate=600" : "public, max-age=300",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}

export async function GET(_req: Request, ctx: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id: raw } = await ctx.params;
  const id = decodeURIComponent(raw).replace(/\.svg$/, "");
  if (!(kind in UNIT)) return svg(badgeSvg(null, ""), false);
  const k = kind as BadgeKind;
  const { chain } = listsEnv();
  const secret = process.env.WICKET_TAG_SECRET ?? "";

  let count: () => Promise<bigint>;
  if (k === "wicket") count = async () => (await chain.stats()).humans;
  else if (k === "list") {
    const meta = readList(id);
    if (!meta) return svg(badgeSvg(null, ""), false);
    count = () => chain.seats(meta.room);
  } else if (k === "key") {
    if (!isService(id)) return svg(badgeSvg(null, ""), false);
    count = () => chain.seats(keyRoom(id));
  } else {
    const t = secret ? readBadgeToken(secret, id) : null;
    if (!t || t.p !== (k === "tg" ? "t" : "d")) return svg(badgeSvg(null, ""), false);
    count = () => chain.seats(k === "tg" ? roomTag(secret, Number(t.id)) : discordRoomTag(secret, t.id));
  }
  try {
    return svg(badgeSvg(Number(await count()), UNIT[k]));
  } catch (e) {
    console.error("badge", e instanceof Error ? e.message : e);
    return new Response(badgeSvg(null, ""), { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "no-store" } });
  }
}
