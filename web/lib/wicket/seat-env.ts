import { makeChain } from "./chain.ts";
import { loadHistory } from "./history.ts";
import { loadConfig, loadDiscordConfig } from "./config.ts";
import { makeRest } from "./discord.ts";
import type { LinkPlatform } from "./link.ts";
import type { SeatDeps } from "./seat.ts";
import { makeTg } from "./telegram.ts";

// Server wiring for the verify-page routes. Each platform's env is loaded only when a link for
// that platform arrives, so a deployment with only Telegram (or only Discord) still works.

const memo: NonNullable<SeatDeps["memo"]> = new Map();
const places: NonNullable<SeatDeps["places"]> = new Map();
const txs: NonNullable<SeatDeps["txs"]> = new Map();
const cache = new Map<LinkPlatform, SeatDeps>();

export function tagSecret(): string | undefined {
  return process.env.WICKET_TAG_SECRET || undefined;
}

/** Throws when the platform isn't configured on this deployment. */
export function seatDeps(p: LinkPlatform): SeatDeps {
  const hit = cache.get(p);
  if (hit) return hit;
  const deployBlock = process.env.WICKET_DEPLOY_BLOCK ? Number(process.env.WICKET_DEPLOY_BLOCK) : undefined;
  let deps: SeatDeps;
  if (p === "t") {
    const cfg = loadConfig();
    deps = {
      chain: makeChain(cfg.wicket, cfg.rpcs, { registry: cfg.registry, deployBlock, history: loadHistory }),
      tagSecret: cfg.tagSecret,
      wicket: cfg.wicket,
      siteUrl: cfg.siteUrl,
      telegram: { tg: makeTg(cfg.botToken), botUsername: cfg.botUsername },
      log: console.error,
      memo,
      places,
      txs,
    };
  } else {
    const cfg = loadDiscordConfig();
    deps = {
      chain: makeChain(cfg.wicket, cfg.rpcs, { deployBlock, history: loadHistory }),
      tagSecret: cfg.tagSecret,
      wicket: cfg.wicket,
      siteUrl: cfg.siteUrl,
      discord: { rest: makeRest(cfg.botToken) },
      log: console.error,
      memo,
      places,
      txs,
    };
  }
  cache.set(p, deps);
  return deps;
}
