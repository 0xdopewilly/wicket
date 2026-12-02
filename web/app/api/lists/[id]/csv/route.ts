import { listCsv } from "@/lib/wicket/list-view.ts";
import { listFail } from "@/lib/wicket/lists-env.ts";
import { cachedList } from "@/lib/wicket/list-cache.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/lists/<id>/csv: every current entry, for the list's creator to export.

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const pending = cachedList(id);
  if (!pending) return listFail(404, "This list link isn't valid. Check you copied all of it.", "bad-list");
  try {
    const state = await pending;
    return new Response(listCsv(state), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="wicket-list-${state.view.meta.room.slice(2, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    console.error("list csv", e instanceof Error ? e.message : e);
    return listFail(503, "BNB Chain didn't answer just now. Try again.", "unavailable");
  }
}
