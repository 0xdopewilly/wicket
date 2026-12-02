import { after } from "next/server";
import { makeChain } from "@/lib/wicket/chain.ts";
import { loadDiscordConfig } from "@/lib/wicket/config.ts";
import { editOriginal, makeRest, verifyDiscordRequest } from "@/lib/wicket/discord.ts";
import { handleInteraction, type Interaction } from "@/lib/wicket/discord-bot.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const cfg = loadDiscordConfig();
  const body = await req.text();
  // Discord signs every interaction; anything unsigned is not Discord.
  if (!verifyDiscordRequest(cfg.publicKey, req.headers.get("x-signature-ed25519"), req.headers.get("x-signature-timestamp"), body)) {
    return new Response("invalid request signature", { status: 401 });
  }
  const reply = handleInteraction(JSON.parse(body) as Interaction, {
    rest: makeRest(cfg.botToken),
    chain: makeChain(cfg.wicket, cfg.rpcs),
    tagSecret: cfg.tagSecret,
    wicket: cfg.wicket,
    siteUrl: cfg.siteUrl,
    editOriginal,
    followup: async (appId, token, payload) => {
      const res = await fetch(`https://discord.com/api/v10/webhooks/${appId}/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`followup ${res.status}`);
    },
    log: console.error,
  });
  // Answer inside Discord's 3-second window, then do the chain read and role change.
  if (reply.later) after(reply.later);
  return Response.json(reply.body);
}
