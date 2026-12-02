// Registers the production webhook. Usage: node --env-file=... scripts/set-webhook.ts https://site/api/telegram
import { loadConfig } from "../lib/wicket/config.ts";
import { makeTg } from "../lib/wicket/telegram.ts";

const url = process.argv[2];
if (!url) throw new Error("usage: set-webhook.ts <https url>");
const cfg = loadConfig();
const tg = makeTg(cfg.botToken);
console.log(
  await tg("setWebhook", {
    url,
    secret_token: cfg.webhookSecret,
    allowed_updates: ["message", "callback_query", "chat_member", "my_chat_member", "chat_join_request"],
    drop_pending_updates: true,
  }),
);
console.log(await tg("getWebhookInfo"));
