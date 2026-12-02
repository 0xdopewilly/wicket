import { timingSafeEqual } from "node:crypto";
import { makeChain } from "@/lib/wicket/chain.ts";
import { loadDiscordConfig } from "@/lib/wicket/config.ts";
import { makeRest } from "@/lib/wicket/discord.ts";
import { sweep } from "@/lib/wicket/discord-sweep.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called every 15 minutes by .github/workflows/discord-sweep.yml with the shared CRON_SECRET.
async function run(req: Request) {
  const cfg = loadDiscordConfig();
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${cfg.cronSecret}`);
  if (!cfg.cronSecret || got.length !== want.length || !timingSafeEqual(got, want)) {
    return new Response("forbidden", { status: 403 });
  }
  const result = await sweep({ rest: makeRest(cfg.botToken), chain: makeChain(cfg.wicket, cfg.rpcs), tagSecret: cfg.tagSecret, log: console.error });
  return Response.json({ ok: result.failed.length === 0, ...result, at: new Date().toISOString() });
}

export const POST = run;
export const GET = run;
