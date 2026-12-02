// Runtime configuration, read from the environment (Vercel env or local .env files).

export type Config = {
  botToken: string;
  botUsername: string;
  webhookSecret: string;
  tagSecret: string;
  wicket: `0x${string}`;
  registry: `0x${string}`;
  rpcs: string[];
  siteUrl: string;
};

const REGISTRY = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F";
const DEFAULT_RPCS = [
  "https://bsc-rpc.publicnode.com",
  "https://bsc-dataseed.bnbchain.org",
  "https://bsc-dataseed1.defibit.io",
];

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}

export function loadConfig(): Config {
  return {
    botToken: need("TELEGRAM_BOT_TOKEN"),
    botUsername: need("TELEGRAM_BOT_USERNAME").replace(/^@/, ""),
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET ?? "",
    tagSecret: need("WICKET_TAG_SECRET"),
    wicket: need("WICKET_ADDRESS") as `0x${string}`,
    registry: (process.env.AGENT_ID_REGISTRY ?? REGISTRY) as `0x${string}`,
    rpcs: (process.env.BSC_RPC ? process.env.BSC_RPC.split(",") : DEFAULT_RPCS).map((s) => s.trim()).filter(Boolean),
    siteUrl: (process.env.SITE_URL ?? "https://getwicket.vercel.app").replace(/\/$/, ""),
  };
}

export type DiscordConfig = {
  appId: string;
  publicKey: string;
  botToken: string;
  cronSecret: string;
  tagSecret: string;
  wicket: `0x${string}`;
  rpcs: string[];
  siteUrl: string;
};

export function loadDiscordConfig(): DiscordConfig {
  const base = {
    tagSecret: need("WICKET_TAG_SECRET"),
    wicket: need("WICKET_ADDRESS") as `0x${string}`,
    rpcs: (process.env.BSC_RPC ? process.env.BSC_RPC.split(",") : DEFAULT_RPCS).map((s) => s.trim()).filter(Boolean),
    siteUrl: (process.env.SITE_URL ?? "https://getwicket.vercel.app").replace(/\/$/, ""),
  };
  return {
    ...base,
    appId: need("DISCORD_APP_ID"),
    publicKey: need("DISCORD_PUBLIC_KEY"),
    botToken: need("DISCORD_BOT_TOKEN"),
    cronSecret: process.env.CRON_SECRET ?? "",
  };
}
