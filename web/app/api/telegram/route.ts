import { handleUpdate, type Update } from "@/lib/wicket/bot.ts";
import { makeChain } from "@/lib/wicket/chain.ts";
import { loadConfig } from "@/lib/wicket/config.ts";
import { makeTg } from "@/lib/wicket/telegram.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Activity-gate memo (chat:user -> recheck time). Survives between requests on a warm instance;
// losing it only costs an extra chain read.
const memo = new Map<string, number>();

export async function POST(req: Request) {
  const cfg = loadConfig();
  // Telegram echoes the secret we registered with setWebhook; anything else is not Telegram.
  if (!cfg.webhookSecret || req.headers.get("x-telegram-bot-api-secret-token") !== cfg.webhookSecret) {
    return new Response("forbidden", { status: 403 });
  }
  const update = (await req.json()) as Update;
  await handleUpdate(update, {
    tg: makeTg(cfg.botToken),
    chain: makeChain(cfg.wicket, cfg.rpcs),
    tagSecret: cfg.tagSecret,
    botUsername: cfg.botUsername,
    wicket: cfg.wicket,
    siteUrl: cfg.siteUrl,
    log: console.error,
    memo,
  });
  return Response.json({ ok: true });
}
