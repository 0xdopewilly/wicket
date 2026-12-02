// Registers Wicket's slash commands and app settings with Discord.
// Usage: node --env-file=../.env scripts/discord-register.ts [interactions-url]
const app = process.env.DISCORD_APP_ID!;
const token = process.env.DISCORD_BOT_TOKEN!;
const api = (method: string, path: string, body?: unknown) =>
  fetch(`https://discord.com/api/v10${path}`, {
    method,
    headers: { authorization: `Bot ${token}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));

const GUILD_ONLY = { contexts: [0], integration_types: [0] };
const commands = [
  { name: "verify", description: "Prove you are a unique human here with your Binance Agent ID", ...GUILD_ONLY },
  { name: "wicket", description: "How many verified humans this server has, read from BNB Chain", ...GUILD_ONLY },
  {
    name: "wicket-setup",
    description: "Admins: create the Wicket Verified role and post the verify panel in this channel",
    default_member_permissions: String(1n << 28n), // Manage Roles
    ...GUILD_ONLY,
  },
];

const put = await api("PUT", `/applications/${app}/commands`, commands);
console.log("commands:", put.status, Array.isArray(put.body) ? put.body.map((c: { name: string }) => c.name).join(", ") : put.body);

const url = process.argv[2];
const patch = await api("PATCH", "/applications/@me", {
  description:
    "One account per human, proven by a Binance Agent ID on BNB Chain. Members verify with one transaction from their own agent; no wallet connection.",
  flags: 1 << 15, // GATEWAY_GUILD_MEMBERS_LIMITED: lets the sweep list role holders
  install_params: { scopes: ["bot", "applications.commands"], permissions: String((1n << 28n) | (1n << 10n) | (1n << 11n) | (1n << 14n)) },
  integration_types_config: { "0": { oauth2_install_params: { scopes: ["bot", "applications.commands"], permissions: String((1n << 28n) | (1n << 10n) | (1n << 11n) | (1n << 14n)) } } },
  ...(url ? { interactions_endpoint_url: url } : {}),
});
console.log("app:", patch.status, patch.body?.message ?? "", "flags", patch.body?.flags, "endpoint", patch.body?.interactions_endpoint_url);
export {};
