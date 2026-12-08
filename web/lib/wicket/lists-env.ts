import type { Hex } from "viem";
import { AGENT_ID_REGISTRY } from "./abi.ts";
import { makeChain, type Chain } from "./chain.ts";
import { loadHistory } from "./history.ts";
import { makeListChain } from "./list-chain.ts";
import type { ListError } from "./list-types.ts";
import type { ListDeps } from "./list-view.ts";

// Server wiring for Wicket Lists. Lists need no bot secrets: only the contract, BNB Chain RPCs and
// the site URL.

const DEFAULT_WICKET = "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10";
const DEFAULT_RPCS = ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org", "https://bsc-dataseed1.defibit.io"];

export type ListsEnv = ListDeps & { chain: Chain; wicket: `0x${string}`; siteUrl: string };

let deps: ListsEnv | null = null;

export function listsEnv(): ListsEnv {
  if (deps) return deps;
  const wicket = (process.env.WICKET_ADDRESS || DEFAULT_WICKET) as `0x${string}`;
  const rpcs = (process.env.BSC_RPC ? process.env.BSC_RPC.split(",") : DEFAULT_RPCS).map((s) => s.trim()).filter(Boolean);
  const registry = (process.env.AGENT_ID_REGISTRY || AGENT_ID_REGISTRY) as `0x${string}`;
  const deployBlock = process.env.WICKET_DEPLOY_BLOCK ? Number(process.env.WICKET_DEPLOY_BLOCK) : undefined;
  deps = {
    chain: makeChain(wicket, rpcs, { registry, deployBlock, history: loadHistory }),
    lc: makeListChain(wicket, rpcs, registry),
    history: loadHistory,
    wicket,
    siteUrl: (process.env.SITE_URL || "https://getwicket.vercel.app").replace(/\/$/, ""),
    logs: new Map(),
    times: new Map(),
    names: new Map(),
    draws: new Map(),
    closeAt: new Map(),
  };
  return deps;
}

export function listFail(status: number, error: string, code: ListError["code"]): Response {
  return Response.json({ error, code } satisfies ListError, { status, headers: { "cache-control": "no-store" } });
}

/** A tiny in-memory rate limit: true when `key` was seen less than `gapMs` ago. */
export function tooSoon(seen: Map<string, number>, key: string, gapMs: number, now = Date.now()): boolean {
  if (now - (seen.get(key) ?? 0) < gapMs) return true;
  if (seen.size > 5_000) seen.clear();
  seen.set(key, now);
  return false;
}

export const asPass = (s: string | null): Hex | null => (s && /^0x[0-9a-fA-F]{64}$/.test(s) ? (s.toLowerCase() as Hex) : null);
export const asWallet = (s: string | null): `0x${string}` | null => (s && /^0x[0-9a-fA-F]{40}$/.test(s) ? (s as `0x${string}`) : null);
