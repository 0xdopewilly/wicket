import { cleanLabel, packPass, readList } from "@/lib/wicket/lists.ts";
import { listFail, listsEnv } from "@/lib/wicket/lists-env.ts";
import type { Ticket } from "@/lib/wicket/list-types.ts";
import { agentPrompt, enterCalldata } from "@/lib/wicket/tags.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/lists/<id>/ticket[?label=handle] -> Ticket: a fresh pass and the one call the entrant's
// agent sends. The prompt is fixed wording; the list title never goes into it.

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const meta = readList(id);
  if (!meta) return listFail(404, "This list link isn't valid. Check you copied all of it.", "bad-list");
  if (meta.closes && Date.now() / 1000 > meta.closes) return listFail(409, "This list has closed.", "closed");
  const l = cleanLabel(new URL(req.url).searchParams.get("label"));
  if (!l.ok) return listFail(400, "A handle can be up to 15 letters, numbers, dots or underscores.", "bad-input");

  const { wicket } = listsEnv();
  const pass = packPass(l.label);
  const calldata = enterCalldata(meta.room, pass);
  const ticket: Ticket = { room: meta.room, pass, ...(l.label ? { label: l.label } : {}), to: wicket, calldata, prompt: agentPrompt("list", wicket, calldata) };
  return Response.json(ticket, { headers: { "cache-control": "no-store" } });
}
