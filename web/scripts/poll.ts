// Local runner: long-polls Telegram instead of using the webhook. Same handler as production.
// Usage: node --env-file=../.env --env-file=.env.local scripts/poll.ts
import { handleUpdate, type Update } from "../lib/wicket/bot.ts";

const memo = new Map<string, number>();
import { makeChain } from "../lib/wicket/chain.ts";
import { loadConfig } from "../lib/wicket/config.ts";
import { makeTg } from "../lib/wicket/telegram.ts";

const cfg = loadConfig();
const tg = makeTg(cfg.botToken);
const chain = makeChain(cfg.wicket, cfg.rpcs);
await tg("deleteWebhook", { drop_pending_updates: false });
console.log(`polling as @${cfg.botUsername}, wicket ${cfg.wicket}, rpc ${cfg.rpcs[0]}`);
let offset = 0;
for (;;) {
  try {
    const updates = await tg<Update[]>("getUpdates", {
      offset,
      timeout: 25,
      allowed_updates: ["message", "callback_query", "chat_member", "my_chat_member", "chat_join_request"],
    });
    for (const u of updates) {
      offset = u.update_id + 1;
      console.log("update", u.update_id, Object.keys(u).filter((k) => k !== "update_id").join(","));
      await handleUpdate(u, { tg, chain, tagSecret: cfg.tagSecret, botUsername: cfg.botUsername, wicket: cfg.wicket, siteUrl: cfg.siteUrl, log: console.error, memo });
    }
  } catch (e) {
    console.error("poll error", e instanceof Error ? e.message : e);
    await new Promise((r) => setTimeout(r, 3000));
  }
}
