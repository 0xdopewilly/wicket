import { formatEther, getAddress, type Hex } from "viem";
import { admitById, type Deps as TgDeps } from "./bot.ts";
import type { Chain } from "./chain.ts";
import { admitDiscord, type DiscordDeps } from "./discord-bot.ts";
import type { Rest } from "./discord.ts";
import type { Link } from "./link.ts";
import type { Admit, Check, Platform, Preflight, SeatView } from "./seat-types.ts";
import type { Tg } from "./telegram.ts";
import { agentPrompt, discordPassTag, discordRoomTag, enterCalldata, passTag, roomTag } from "./tags.ts";

export type { Admit, Check, Platform, Preflight, SeatView } from "./seat-types.ts";

// The live verify page's server side. The page polls seatView(); the moment the member's seat is
// valid on BNB Chain it lets them in (Telegram unmute / join approval, Discord role) without
// anyone tapping "Check my seat". preflight() answers "will my agent's transaction work?" for a
// wallet or Agent ID name before anything is sent, by simulating enter() from that wallet.

export type SeatDeps = {
  chain: Chain;
  tagSecret: string;
  wicket: `0x${string}`;
  siteUrl: string;
  telegram?: { tg: Tg; botUsername: string };
  discord?: { rest: Rest };
  log?: (...a: unknown[]) => void;
  /** token -> view, held briefly after an admit so a polling page doesn't re-hit Telegram or Discord. */
  memo?: Map<string, { view: SeatView; until: number }>;
  /** community -> name and link. */
  places?: Map<string, { place: string; placeUrl?: string; until: number }>;
  /** room:holder:pass -> the transaction that took the seat. */
  txs?: Map<string, { tx: Hex; block: number } | null>;
  now?: () => number;
};

const ZERO = "0x0000000000000000000000000000000000000000";
const ADMITTED_MS = 20_000;
const NOT_YET_MS = 8_000;
const PLACE_MS = 10 * 60_000;
const MAP_MAX = 5_000;
/** Gas for a first seat when the simulation can't estimate (a measured first seat used 193,567). */
const FALLBACK_GAS = 200_000n;

const platformOf = (l: Link): Platform => (l.p === "t" ? "telegram" : "discord");
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function tagsFor(l: Link, secret: string): { room: Hex; pass: Hex } {
  if (l.p === "t") {
    const chat = Number(l.chat);
    return { room: roomTag(secret, chat), pass: passTag(secret, chat, Number(l.user)) };
  }
  return { room: discordRoomTag(secret, l.chat), pass: discordPassTag(secret, l.chat, l.user) };
}

export async function seatView(link: Link, d: SeatDeps, token = JSON.stringify(link)): Promise<SeatView> {
  const now = (d.now ?? Date.now)();
  const hit = d.memo?.get(token);
  if (hit && hit.until > now) return hit.view;

  const platform = platformOf(link);
  const { room, pass } = tagsFor(link, d.tagSecret);
  const calldata = enterCalldata(room, pass);
  const [st, head, where] = await Promise.all([d.chain.status(room, pass), d.chain.head(), place(link, d, now)]);

  const view: SeatView = {
    platform,
    ...where,
    room,
    pass,
    to: d.wicket,
    calldata,
    prompt: agentPrompt(platform, d.wicket, calldata),
    state: st.valid ? "seated" : st.holder !== ZERO ? "stale" : "open",
    head,
    exp: link.exp,
  };
  if (st.holder !== ZERO) view.holder = st.holder;
  if (!st.valid) return view;

  const [handle, entered, admit] = await Promise.all([
    d.chain.handleOf(st.holder).catch(() => ""),
    findTx(room, st.holder, pass, d),
    letIn(link, st.holder, where.place, d),
  ]);
  if (handle) view.handle = handle;
  if (entered) {
    view.tx = entered.tx;
    view.block = entered.block;
  }
  view.admit = admit;
  if (d.memo) {
    if (d.memo.size >= MAP_MAX) d.memo.clear();
    d.memo.set(token, { view, until: now + (admit.ok ? ADMITTED_MS : NOT_YET_MS) });
  }
  return view;
}

async function letIn(link: Link, holder: string, title: string, d: SeatDeps): Promise<Admit> {
  if (link.p === "t") {
    if (!d.telegram) return { ok: false, reason: "error", message: "Wicket's Telegram bot isn't connected here." };
    const tgDeps: TgDeps = { ...d.telegram, chain: d.chain, tagSecret: d.tagSecret, wicket: d.wicket, siteUrl: d.siteUrl, log: d.log };
    return admitById(Number(link.chat), Number(link.user), link.msg, holder, title, tgDeps);
  }
  if (!d.discord) return { ok: false, reason: "error", message: "Wicket's Discord app isn't connected here." };
  const unused = async () => {
    throw new Error("not an interaction");
  };
  const dDeps: DiscordDeps = { rest: d.discord.rest, chain: d.chain, tagSecret: d.tagSecret, wicket: d.wicket, siteUrl: d.siteUrl, editOriginal: unused, followup: unused, log: d.log };
  return admitDiscord(link.chat, link.user, dDeps);
}

async function findTx(room: Hex, holder: `0x${string}`, pass: Hex, d: SeatDeps) {
  const key = `${room}:${holder}:${pass}`.toLowerCase();
  if (d.txs?.has(key)) return d.txs.get(key) ?? null;
  const found = await d.chain.findEntered(room, holder, pass).catch(() => null);
  if (found && d.txs) {
    if (d.txs.size >= MAP_MAX) d.txs.clear();
    d.txs.set(key, found); // only hits are kept: a miss may be an RPC hiccup
  }
  return found;
}

async function place(link: Link, d: SeatDeps, now: number): Promise<{ place: string; placeUrl?: string }> {
  const key = `${link.p}:${link.chat}`;
  const hit = d.places?.get(key);
  if (hit && hit.until > now) return { place: hit.place, ...(hit.placeUrl ? { placeUrl: hit.placeUrl } : {}) };

  let out: { place: string; placeUrl?: string };
  if (link.p === "t") {
    const chat = d.telegram
      ? await d.telegram.tg<{ title?: string; username?: string }>("getChat", { chat_id: Number(link.chat) }).catch(() => null)
      : null;
    out = { place: chat?.title || "the group" };
    if (chat?.username) out.placeUrl = `https://t.me/${chat.username}`;
    else if (link.chat.startsWith("-100")) out.placeUrl = `https://t.me/c/${link.chat.slice(4)}/${link.msg ?? 1}`;
  } else {
    const guild = d.discord ? await d.discord.rest<{ name?: string }>("GET", `/guilds/${link.chat}`).catch(() => null) : null;
    out = { place: guild?.name || "this server", placeUrl: `https://discord.com/channels/${link.chat}` };
  }
  if (d.places) {
    if (d.places.size >= MAP_MAX) d.places.clear();
    d.places.set(key, { ...out, until: now + PLACE_MS });
  }
  return out;
}

// ---- preflight ----------------------------------------------------------------------------------

/** Turn what a member typed (Agent ID name or wallet) into a wallet, or explain why not. */
export function parseWho(input: string): { wallet: `0x${string}` } | { name: string } | null {
  const s = input.trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) {
    try {
      return { wallet: getAddress(s.toLowerCase()) };
    } catch {
      return null;
    }
  }
  if (/^0x/i.test(s)) return null; // a mistyped address, not a name
  const name = s.replace(/^@/, "").replace(/\.ai$/i, "").toLowerCase();
  return /^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u.test(name) ? { name } : null;
}

export async function preflight(link: Link, input: string, d: SeatDeps): Promise<Preflight> {
  const { room, pass } = tagsFor(link, d.tagSecret);
  return preflightCore(room, pass, input, d.chain, "seat");
}

type Line = { label: string; detail: string };
type Words = {
  mine: Line;
  member: Line;
  takeover: Line;
  free: Line;
  passTaken: (holder: string) => Line;
  alreadySeated: Line;
  broken: string;
};

/** What the seat checks say: a community seat (verify links) or a list entry (Wicket Lists). */
const WORDS: Record<"seat" | "list" | "setup", Words> = {
  seat: {
    mine: { label: "Already seated for this account", detail: "Nothing to send. This page lets you in." },
    member: {
      label: "This Agent ID already verified another account here",
      detail:
        "One seat per Agent ID in each community. To move it to this account, ask your agent to call leave on the Wicket contract for this room, then send the instruction again.",
    },
    takeover: { label: "Free to take", detail: "The wallet that held this account's seat lost its Agent ID, so your transaction takes the seat over." },
    free: { label: "No seat here yet", detail: "This Agent ID can take one seat in this community." },
    passTaken: (h) => ({ label: "Another Agent ID holds this account's seat", detail: `Wallet ${h} took it first. If that isn't yours, tell an admin.` }),
    alreadySeated: { label: "This Agent ID already verified another account here", detail: "One seat per Agent ID in each community." },
    broken: "This link is broken. Tap Verify again for a new one.",
  },
  list: {
    mine: { label: "Already on this list with this ticket", detail: "Nothing to send." },
    member: {
      label: "This Agent ID is already on this list",
      detail: "One entry per Agent ID on each list. To enter with a new ticket, ask your agent to call leave on the Wicket contract for this list first.",
    },
    takeover: { label: "Free to take", detail: "The wallet that held this ticket lost its Agent ID, so your transaction takes the entry over." },
    free: { label: "Not on this list yet", detail: "This Agent ID can enter once." },
    passTaken: (h) => ({ label: "Someone else used this ticket", detail: `Wallet ${h} entered with it first. Get a new ticket and send that instead.` }),
    alreadySeated: { label: "This Agent ID is already on this list", detail: "One entry per Agent ID on each list." },
    broken: "This ticket is broken. Get a new one.",
  },
  // The /start setup check simulates an entry into a fresh room, so only "free" can come up.
  setup: {
    mine: { label: "Already entered", detail: "Nothing to send." },
    member: { label: "Already entered", detail: "One entry per Agent ID on each list." },
    takeover: { label: "Free to take", detail: "The entry is free." },
    free: { label: "Can enter Wicket lists", detail: "One entry per Agent ID on each list, from this wallet." },
    passTaken: (h) => ({ label: "Ticket already used", detail: `Wallet ${h} used it.` }),
    alreadySeated: { label: "Already entered", detail: "One entry per Agent ID on each list." },
    broken: "Something went wrong. Check again.",
  },
};

/**
 * Would enter(room, pass) work if this wallet (or Agent ID name) sent it now? Resolves the name,
 * checks the Agent ID, the one-seat rule and gas, and simulates the call. Shared by verify links
 * ("seat") and Wicket Lists ("list"); only the wording differs.
 */
export async function preflightCore(room: Hex, pass: Hex, input: string, chain: Chain, kind: "seat" | "list" | "setup"): Promise<Preflight> {
  const w = WORDS[kind];
  const d = { chain };
  const checks: Check[] = [];
  const done = (extra: Partial<Preflight> = {}): Preflight => ({ ...extra, checks, ready: checks.length > 1 && checks.every((c) => c.ok) });

  // 1. Who is this?
  const who = parseWho(input);
  if (!who) {
    checks.push({
      key: "resolve",
      ok: false,
      label: "That isn't an Agent ID name or a wallet address",
      detail: "Type your Agent ID name, like ada.ai, or paste the wallet address your agent sends from.",
    });
    return done();
  }
  let wallet: `0x${string}`;
  let handle: string;
  if ("name" in who) {
    const owner = await d.chain.ownerOfHandle(who.name);
    if (owner === ZERO) {
      checks.push({
        key: "resolve",
        ok: false,
        label: `No Agent ID is called ${who.name}.ai`,
        detail: "Check the spelling, or paste the wallet address your agent sends from.",
      });
      return done();
    }
    wallet = owner;
    handle = who.name;
    checks.push({ key: "resolve", ok: true, label: `Found ${handle}.ai`, detail: `The name points to wallet ${short(wallet)}.` });
  } else {
    wallet = who.wallet;
    handle = await d.chain.handleOf(wallet);
    checks.push({
      key: "resolve",
      ok: true,
      label: handle ? `This wallet is ${handle}.ai` : "Wallet found",
      detail: handle ? `Agent ID name ${handle}.ai is registered to ${short(wallet)}.` : "This wallet has no Agent ID name.",
    });
  }
  const base: Partial<Preflight> = { wallet, ...(handle ? { handle } : {}) };

  // 2. Does it hold an Agent ID that resolves back to it?
  const [agent, member, st, price, bal] = await Promise.all([
    d.chain.isAgent(wallet),
    d.chain.isMember(room, wallet),
    d.chain.status(room, pass),
    d.chain.gasPrice(),
    d.chain.balance(wallet),
  ]);
  const balanceBnb = bnb(bal);
  if (!agent) {
    checks.push({
      key: "agent",
      ok: false,
      label: "No working Agent ID on this wallet",
      detail:
        "Wicket only seats a wallet that holds an Agent ID whose name points back to it. Use the wallet your agent sends from, or claim an Agent ID in the Binance app first.",
    });
    return done({ ...base, balanceBnb });
  }
  checks.push({ key: "agent", ok: true, label: "Holds a working Agent ID", detail: "Its name points back to this wallet, which is what Wicket checks." });

  // 3. One seat per Agent ID per community.
  const mine = st.valid && st.holder.toLowerCase() === wallet.toLowerCase();
  if (mine) {
    checks.push({ key: "seat", ok: true, ...w.mine });
    return done({ ...base, balanceBnb });
  }
  if (member) {
    checks.push({ key: "seat", ok: false, ...w.member });
    return done({ ...base, balanceBnb });
  }
  checks.push(
    st.holder !== ZERO && !st.valid ? { key: "seat", ok: true, ...w.takeover } : { key: "seat", ok: true, ...w.free },
  );

  // 4. Would the transaction go through right now?
  const sim = await d.chain.simulateEnter(wallet, room, pass);
  if (sim.ok) {
    checks.push({ key: "sim", ok: true, label: "The transaction goes through", detail: "Simulated on BNB Chain just now, sent from this wallet." });
  } else if (sim.error === "PassTaken") {
    checks.push({ key: "sim", ok: false, ...w.passTaken(short(sim.arg ?? ZERO)) });
  } else if (sim.error === "NoAgentID") {
    checks.push({ key: "sim", ok: false, label: "BNB Chain says this wallet has no working Agent ID", detail: "Use the wallet that holds your Agent ID." });
  } else if (sim.error === "AlreadySeated") {
    checks.push({ key: "sim", ok: false, ...w.alreadySeated });
  } else {
    checks.push({
      key: "sim",
      ok: false,
      label: "The simulation failed",
      detail: sim.error === "EmptyTag" ? w.broken : `BNB Chain said: ${(sim.arg ?? "no reason").slice(0, 160)}`,
    });
  }

  // 5. Enough BNB for gas?
  const cost = (sim.ok ? sim.gas : FALLBACK_GAS) * price;
  const costBnb = bnb(cost, true);
  const enough = bal * 10n >= cost * 12n;
  checks.push(
    enough
      ? { key: "gas", ok: true, label: "Enough BNB for gas", detail: `Sending costs about ${costBnb} BNB; this wallet has ${balanceBnb} BNB.` }
      : {
          key: "gas",
          ok: false,
          label: "Not enough BNB for gas",
          detail: `Sending costs about ${costBnb} BNB and this wallet has ${balanceBnb} BNB. Add a little BNB on BNB Chain to this wallet first.`,
        },
  );
  return done({ ...base, costBnb, balanceBnb });
}

/** Wei as a short BNB string: three significant digits (rounded up for costs, down for balances). */
export function bnb(wei: bigint, up = false): string {
  if (wei <= 0n) return "0";
  const [int, frac = ""] = formatEther(wei).split(".");
  if (int !== "0") {
    const digits = Math.max(0, 3 - int.length);
    return digits ? `${int}.${frac.padEnd(digits, "0").slice(0, digits)}`.replace(/\.?0+$/, "") : int;
  }
  const lead = frac.search(/[1-9]/);
  const keep = lead + 3;
  let n = BigInt(frac.padEnd(keep, "0").slice(0, keep));
  if (up && /[1-9]/.test(frac.slice(keep))) n += 1n;
  const s = n.toString().padStart(keep, "0").replace(/0+$/, "");
  return s ? `0.${s}` : "0";
}
