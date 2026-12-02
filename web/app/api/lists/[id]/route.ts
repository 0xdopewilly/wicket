import { asPass, asWallet, listFail, listsEnv } from "@/lib/wicket/lists-env.ts";
import { mineOf } from "@/lib/wicket/list-view.ts";
import { cachedList } from "@/lib/wicket/list-cache.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/lists/<id>[?pass=0x…&who=0x…] -> ListView. Entries come from the room's events on BNB
// Chain, each re-checked against the contract. With a pass (the viewer's ticket), `mine` says
// whether that entry has landed.

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const rawPass = url.searchParams.get("pass");
  const pass = asPass(rawPass);
  if (rawPass && !pass) return listFail(400, "That ticket isn't valid.", "bad-input");
  const who = asWallet(url.searchParams.get("who")) ?? undefined;

  const pending = cachedList(id);
  if (!pending) return listFail(404, "This list link isn't valid. Check you copied all of it.", "bad-list");
  try {
    const state = await pending;
    const view = pass ? { ...state.view, mine: await mineOf(state, pass, who, listsEnv()) } : state.view;
    return Response.json(view, {
      headers: { "cache-control": pass ? "no-store" : "public, s-maxage=5, stale-while-revalidate=30" },
    });
  } catch (e) {
    console.error("list view", e instanceof Error ? e.message : e);
    return listFail(503, "BNB Chain didn't answer just now. Retrying.", "unavailable");
  }
}
