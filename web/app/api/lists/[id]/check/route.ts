import { packPass, readList } from "@/lib/wicket/lists.ts";
import { asPass, listFail, listsEnv, tooSoon } from "@/lib/wicket/lists-env.ts";
import { asLang, preflightCore } from "@/lib/wicket/seat.ts";
import { withoutWallet } from "@/lib/wicket/privacy.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/lists/<id>/check {who, pass?} -> Preflight: would this wallet (or Agent ID name) get on
// the list? Simulates enter() with the entrant's ticket, or a throwaway pass when none is given.

const last = new Map<string, number>();

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const meta = readList(id);
  if (!meta) return listFail(404, "This list link isn't valid. Check you copied all of it.", "bad-list");
  if (meta.closes && Date.now() / 1000 > meta.closes) return listFail(409, "This list has closed.", "closed");
  const body = (await req.json().catch(() => null)) as { who?: unknown; pass?: unknown; lang?: unknown } | null;
  const who = typeof body?.who === "string" ? body.who.trim() : "";
  if (!who || who.length > 100) return listFail(400, "Type an Agent ID name or a wallet address.", "bad-input");
  const given = typeof body?.pass === "string" ? asPass(body.pass) : null;
  if (body?.pass !== undefined && !given) return listFail(400, "That ticket isn't valid.", "bad-input");

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (tooSoon(last, `${ip}:${id}`, 1_000)) return listFail(429, "One check at a time. Try again in a second.", "slow-down");
  try {
    const out = await preflightCore(meta.room, given ?? packPass(undefined), who, listsEnv().chain, "list", asLang(body?.lang));
    return Response.json(withoutWallet(who, out), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("list preflight", e instanceof Error ? e.message : e);
    return listFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}
