#!/usr/bin/env node
// wicket-mcp: MCP tools for AI agents using Wicket, one account per human proven by Binance Agent ID on BNB Chain.
//   wicket_check       is this Agent ID (or wallet) ready to enter? simulates the real call on BNB Chain, sends nothing
//   wicket_make_list   make a Wicket list (title, closing time, winners) and get its share link
//   wicket_list        read a list: entries, who is in, closed or open, the block-hash draw and its winners
//   wicket_ticket      get a ticket: the one contract call the member's Binance Agentic Wallet sends to get on a list
//   wicket_seat        read a Telegram/Discord verify link: the seat's state and the call that takes it
//   wicket_member      on-chain: does this wallet hold a working Agent ID, and is it a member of a room or list?
//   wicket_stats       on-chain: Agent ID holders seated and seats across every room
// This server never holds keys and never sends a transaction. Sending is the member's own Agentic Wallet's job,
// after a preview they confirm. Env: WICKET_SITE (default https://getwicket.vercel.app), WICKET_RPC (BNB Chain RPC).
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createPublicClient, getAddress, http, isAddress, keccak256, toBytes } from "viem";
import { bsc } from "viem/chains";

const SITE = (process.env.WICKET_SITE || "https://getwicket.vercel.app").replace(/\/+$/, "");
const RPC = process.env.WICKET_RPC || "https://bsc-rpc.publicnode.com";
const WICKET = "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10";
const REGISTRY = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F";
const BSCSCAN = "https://bscscan.com";
const VERSION = "0.1.1";

const WICKET_ABI = [
  { type: "function", name: "isMember", stateMutability: "view", inputs: [{ name: "room", type: "bytes32" }, { name: "who", type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "isAgent", stateMutability: "view", inputs: [{ name: "who", type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "seats", stateMutability: "view", inputs: [{ name: "room", type: "bytes32" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "humans", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "totalSeats", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
];
const REGISTRY_ABI = [
  { type: "function", name: "handleOf", stateMutability: "view", inputs: [{ name: "owner", type: "address" }], outputs: [{ type: "string" }] },
  { type: "function", name: "ownerOfHandle", stateMutability: "view", inputs: [{ name: "handle", type: "string" }], outputs: [{ type: "address" }] },
];
const ZERO = "0x0000000000000000000000000000000000000000";
const pub = createPublicClient({ chain: bsc, transport: http(RPC), batch: { multicall: true } });

// ---- inputs --------------------------------------------------------------------------------------------------
/** A list link (…/l/<id>) or a bare list id. Only ids are taken from links, so nothing but WICKET_SITE is fetched. */
function listId(input) {
  const s = String(input).trim();
  const m = s.match(/\/l\/([A-Za-z0-9_-]+)/);
  const id = m ? m[1] : s;
  if (!/^[A-Za-z0-9_-]{8,400}$/.test(id)) throw new Error("That isn't a Wicket list link or id. A list link looks like " + SITE + "/l/<id>.");
  return id;
}
/** A verify link (…/v/<token>) or a bare token. */
function seatToken(input) {
  const s = String(input).trim();
  const m = s.match(/\/v\/([A-Za-z0-9._-]+)/);
  const t = m ? m[1] : s;
  if (!/^[A-Za-z0-9._-]{10,300}$/.test(t)) throw new Error("That isn't a Wicket verify link. It looks like " + SITE + "/v/<token>, and the bot sends it in a DM.");
  return t;
}
/** The public room of a list: keccak256("wicket:list:v1:" + id), the same as the site and any contract compute. */
const listRoom = (id) => keccak256(toBytes(`wicket:list:v1:${id}`));
/** name.ai, @name.ai, name, or 0x… → { wallet, handle } via the Agent ID registry. */
async function resolveWho(input) {
  const s = String(input).trim();
  if (isAddress(s)) {
    const wallet = getAddress(s);
    const handle = await pub.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: "handleOf", args: [wallet] }).catch(() => "");
    return { wallet, handle: handle || undefined };
  }
  const name = s.replace(/^@/, "").replace(/\.ai$/i, "").toLowerCase();
  if (!/^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u.test(name)) throw new Error("Give an Agent ID name like ada.ai, or a wallet address.");
  const owner = await pub.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: "ownerOfHandle", args: [name] });
  if (owner === ZERO) throw new Error(`No Agent ID is called ${name}.ai.`);
  return { wallet: getAddress(owner), handle: name };
}

// ---- site API ------------------------------------------------------------------------------------------------
async function api(path, init, retried = false) {
  const r = await fetch(SITE + path, { ...init, headers: { "content-type": "application/json", "user-agent": `wicket-mcp/${VERSION}`, ...(init?.headers ?? {}) } });
  const j = await r.json().catch(() => null);
  // checks are limited to one a second per caller: wait it out once instead of failing the agent's call
  if (r.status === 429 && !retried) {
    await new Promise((res) => setTimeout(res, 1200));
    return api(path, init, true);
  }
  if (!r.ok) throw new Error(j?.error || `Wicket answered ${r.status}.`);
  return j;
}

// ---- output ----------------------------------------------------------------------------------------------------
const out = (text, structured) => ({ content: [{ type: "text", text }], ...(structured ? { structuredContent: structured } : {}) });
const fail = (e) => ({ content: [{ type: "text", text: e instanceof Error ? e.message : String(e) }], isError: true });
const when = (sec) => new Date(sec * 1000).toISOString().replace(".000Z", "Z");
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
/** How the member's agent sends the call: Binance Agentic Wallet, Developer Mode on, preview first. */
const howToSend = (to, data) =>
  [
    "Send it from the member's Binance Agentic Wallet (Developer Mode on), as a contract call:",
    `  binanceChainId 56 · to ${to} · value 0 · inputData ${data}`,
    "With the Agentic Wallet CLI: baw contract-call preview --binanceChainId 56 --from <their wallet> --to " + to + " --value 0 --inputData " + data,
    "Show the member the preview, and only after they confirm: baw contract-call execute --requestId <id from the preview>.",
  ].join("\n");

const server = new McpServer({ name: "wicket", version: VERSION });

server.registerTool(
  "wicket_check",
  {
    title: "Is this Agent ID ready?",
    description:
      "Checks whether a Binance Agent ID (name.ai) or wallet can enter a Wicket list right now: resolves the name, checks the Agent ID points back to the wallet, the one-entry rule, simulates the real enter() call on BNB Chain and checks gas. Sends nothing. Give `list` to check one list; leave it out for a general setup check.",
    inputSchema: {
      who: z.string().describe("Agent ID name (ada.ai) or wallet address (0x…)"),
      list: z.string().optional().describe("A Wicket list link or id (optional)"),
      lang: z.enum(["en", "zh"]).optional().describe("Language of the checks: en (default) or zh (简体中文)"),
    },
  },
  async ({ who, list, lang }) => {
    try {
      const path = list ? `/api/lists/${listId(list)}/check` : "/api/setup/check";
      const p = await api(path, { method: "POST", body: JSON.stringify({ who, lang: lang ?? "en" }) });
      const lines = p.checks.map((c) => `${c.ok ? "✓" : "✕"} ${c.label}: ${c.detail}`);
      const head = p.ready
        ? `Ready. ${p.handle ? p.handle + ".ai" : "This wallet"} can ${list ? "get on the list" : "enter Wicket lists"}${p.costBnb ? ` for about ${p.costBnb} BNB` : ""}.`
        : "Not ready yet. Fix the first ✕, then check again.";
      return out([head, ...lines].join("\n"), p);
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "wicket_make_list",
  {
    title: "Make a Wicket list",
    description:
      "Makes a one-per-human list (a giveaway, an allowlist, a sign-up) and returns its share link. Each Agent ID can enter once. With winners > 0, Wicket draws them from the hash of the first BNB Chain block after closing, which anyone can re-compute. Nothing is stored and no Agent ID is needed to make one.",
    inputSchema: {
      title: z.string().min(1).max(60).describe("The list's title, e.g. \"Friday 50 USDT giveaway\""),
      closes_in_hours: z.number().positive().max(2160).optional().describe("Close the list this many hours from now (max 90 days). Leave out for a list that never closes."),
      winners: z.number().int().min(0).max(100).optional().describe("How many winners to draw at closing (needs closes_in_hours)"),
    },
  },
  async ({ title, closes_in_hours, winners }) => {
    try {
      const closes = closes_in_hours ? Math.floor(Date.now() / 1000 + closes_in_hours * 3600) : 0;
      const r = await api("/api/lists", { method: "POST", body: JSON.stringify({ title, closes, winners: winners ?? 0 }) });
      const m = r.meta;
      const text = [
        `List made: ${r.url}`,
        `Title: ${m.title}`,
        m.closes ? `Closes: ${when(m.closes)}` : "Never closes.",
        m.winners ? `Draws ${m.winners} winner${m.winners > 1 ? "s" : ""} from the first block after closing.` : "No draw.",
        `Room (for isMember in any contract): ${m.room}`,
        "Share the link. Each person's agent enters once with their Agent ID.",
      ].join("\n");
      return out(text, { url: r.url, ...m });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "wicket_list",
  {
    title: "Read a Wicket list",
    description: "Reads a Wicket list from BNB Chain: title, open or closed, how many Agent IDs are on it, the newest entries, and the draw (pending, or the seed and winners).",
    inputSchema: { list: z.string().describe("A Wicket list link or id") },
  },
  async ({ list }) => {
    try {
      const id = listId(list);
      const v = await api(`/api/lists/${id}`);
      const valid = v.entries.filter((e) => e.valid);
      const names = valid.slice(0, 20).map((e) => `${e.name ? e.name + ".ai" : short(e.holder)}${e.label ? " (@" + e.label + ")" : ""}`);
      const lines = [
        `${v.meta.title}: ${SITE}/l/${id}`,
        `${v.closed ? "Closed" : v.meta.closes ? `Open until ${when(v.meta.closes)}` : "Open, no closing time"} · ${valid.length} Agent ID${valid.length === 1 ? "" : "s"} on it`,
        names.length ? `Newest: ${names.join(", ")}` : "Nobody yet.",
      ];
      if (v.draw?.status === "pending") lines.push(`Draw: ${v.meta.winners} winner(s) after ${when(v.draw.closes)}.`);
      if (v.draw?.status === "done")
        lines.push(
          `Draw: seed ${v.draw.seed} (block ${v.draw.closeBlock}, pool ${v.draw.pool}).`,
          ...v.draw.winners.map((w) => `  #${w.rank} ${w.name ? w.name + ".ai" : short(w.holder)}${w.label ? " (@" + w.label + ")" : ""}`),
        );
      return out(lines.join("\n"), { url: `${SITE}/l/${id}`, title: v.meta.title, room: v.meta.room, closes: v.meta.closes, closed: v.closed, onList: valid.length, entries: v.entries.slice(0, 50), draw: v.draw ?? null });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "wicket_ticket",
  {
    title: "Get a ticket for a list",
    description:
      "Gets a fresh ticket for a Wicket list: the one contract call (to, inputData, value 0) the member's own Binance Agentic Wallet sends on BNB Chain to get on the list. This tool sends nothing. The member's agent previews the call and the member confirms it. Call wicket_check first to catch a missing Agent ID, Developer Mode or gas.",
    inputSchema: {
      list: z.string().describe("A Wicket list link or id"),
      label: z.string().max(15).optional().describe("Optional public handle shown next to the entry, e.g. their X username (letters, numbers, dots, underscores)"),
    },
  },
  async ({ list, label }) => {
    try {
      const id = listId(list);
      const q = label ? `?label=${encodeURIComponent(label.replace(/^@/, ""))}` : "";
      const t = await api(`/api/lists/${id}/ticket${q}`);
      const text = [`Ticket for ${SITE}/l/${id}${t.label ? " (@" + t.label + ")" : ""}.`, howToSend(t.to, t.calldata), "", "Or paste this prompt to the agent:", t.prompt].join("\n");
      return out(text, { list: `${SITE}/l/${id}`, binanceChainId: 56, to: t.to, value: "0", inputData: t.calldata, pass: t.pass, room: t.room, prompt: t.prompt });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "wicket_seat",
  {
    title: "Read a verify link",
    description:
      "Reads a Wicket verify link (the bot DMs it to a new Telegram or Discord member): whether the seat is open, seated or needs a new Agent ID, and the contract call that takes it. Sends nothing; once the member's agent sends the call, the group lets them in by itself.",
    inputSchema: { link: z.string().describe("The verify link, " + SITE + "/v/<token>") },
  },
  async ({ link }) => {
    try {
      const token = seatToken(link);
      const v = await api(`/api/v/${token}`, { headers: { "cache-control": "no-store" } });
      const where = `${v.platform === "discord" ? "Discord" : "Telegram"} · ${v.place}`;
      let text;
      if (v.state === "seated")
        text = `Seated in ${where}${v.handle ? " by " + v.handle + ".ai" : ""}${v.block ? `, block ${v.block}` : ""}. ${v.admit?.ok ? "They're in." : v.admit ? v.admit.message : "Letting them in."}`;
      else
        text = [
          v.state === "stale" ? `The seat in ${where} needs a new Agent ID: the wallet that held it lost theirs. Sending the call from the wallet that holds the Agent ID now takes it over.` : `Open seat in ${where}.`,
          howToSend(v.to, v.calldata),
          `The link expires ${when(v.exp)}.`,
        ].join("\n");
      return out(text, { platform: v.platform, place: v.place, state: v.state, handle: v.handle ?? null, holder: v.holder ?? null, binanceChainId: 56, to: v.to, value: "0", inputData: v.calldata, prompt: v.prompt, expires: v.exp });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "wicket_member",
  {
    title: "Agent ID and membership, on-chain",
    description:
      "Reads the Wicket contract on BNB Chain: does this wallet (or Agent ID name) hold a working Agent ID, and, given a room or a list, is it a member? The same isMember(room, wallet) any contract can call to gate a claim, a mint or a vote.",
    inputSchema: {
      who: z.string().describe("Agent ID name (ada.ai) or wallet address"),
      room: z.string().optional().describe("A room (0x… bytes32), or a Wicket list link or id"),
    },
  },
  async ({ who, room }) => {
    try {
      const w = await resolveWho(who);
      const r = room ? (/^0x[0-9a-fA-F]{64}$/.test(room.trim()) ? room.trim() : listRoom(listId(room))) : null;
      const [agent, member] = await Promise.all([
        pub.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "isAgent", args: [w.wallet] }),
        r ? pub.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "isMember", args: [r, w.wallet] }) : Promise.resolve(null),
      ]);
      // A name never comes back as a wallet: only echo the address when the caller gave it.
      const byName = !/^0x[0-9a-fA-F]{40}$/.test(who.trim());
      const name = w.handle ? (byName ? `${w.handle}.ai` : `${w.handle}.ai (${short(w.wallet)})`) : w.wallet;
      const text = [
        `${name} ${agent ? "holds a working Agent ID" : "has no working Agent ID"}.`,
        r ? `${member ? "Member" : "Not a member"} of room ${short(r)}.` : "Give a room or list to check membership.",
      ].join("\n");
      return out(text, { ...(byName ? {} : { wallet: w.wallet }), handle: w.handle ?? null, isAgent: agent, room: r, isMember: member });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "wicket_stats",
  {
    title: "Wicket on BNB Chain",
    description: "Live numbers from the Wicket contract on BNB Chain: Agent ID holders seated and seats across every room.",
    inputSchema: {},
  },
  async () => {
    try {
      const [humans, totalSeats] = await Promise.all([
        pub.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "humans" }),
        pub.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "totalSeats" }),
      ]);
      return out(`${humans} Agent ID holder${humans === 1n ? "" : "s"} seated, ${totalSeats} seat${totalSeats === 1n ? "" : "s"} across rooms. Contract ${WICKET} on BNB Chain: ${BSCSCAN}/address/${WICKET}`, {
        humans: Number(humans),
        totalSeats: Number(totalSeats),
        contract: WICKET,
        chainId: 56,
      });
    } catch (e) {
      return fail(e);
    }
  },
);

await server.connect(new StdioServerTransport());
