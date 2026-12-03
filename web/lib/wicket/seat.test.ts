import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeFunctionData } from "viem";
import { WICKET_ABI } from "./abi.ts";
import type { Chain, Simulation } from "./chain.ts";
import { DiscordError, type Rest } from "./discord.ts";
import { ROLE_NAME, type Role } from "./discord-bot.ts";
import { chainExtras } from "./fake-chain.ts";
import { makeLink, readLink, type Link } from "./link.ts";
import { bnb, parseWho, preflight, seatView, type SeatDeps } from "./seat.ts";
import { TgError, type Tg } from "./telegram.ts";
import { discordPassTag, discordRoomTag, passTag, roomTag } from "./tags.ts";

const SECRET = "test-secret";
const CHAT = -1001234567890;
const USER = 4242;
const G = "1100000000000000001";
const DUSER = "18446744073709551615"; // largest snowflake (2^64 - 1)
const WICKET = "0x00000000000000000000000000000000000000aa" as const;
const HOLDER = "0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2" as const;
const OTHER = "0x2222222222222222222222222222222222222222" as const;
const ZERO = "0x0000000000000000000000000000000000000000" as const;
const NOW = 1_796_000_000;
const TX = `0x${"37".repeat(32)}` as const;

// ---- links --------------------------------------------------------------------------------------

test("links round-trip for Telegram (negative chat, gate message) and Discord (64-bit snowflakes)", () => {
  const t = makeLink(SECRET, { p: "t", chat: CHAT, user: USER, msg: 2147483647, nowSec: NOW });
  assert.match(t, /^[A-Za-z0-9._-]+$/);
  assert.ok(t.length <= 64, `${t.length}`);
  const r = readLink(SECRET, t, NOW + 60);
  assert.ok(r.ok);
  assert.deepEqual(r.link, { p: "t", chat: String(CHAT), user: String(USER), msg: 2147483647, exp: NOW + 7 * 24 * 3600 });

  const d = makeLink(SECRET, { p: "d", chat: G, user: DUSER, nowSec: NOW });
  const rd = readLink(SECRET, d, NOW);
  assert.ok(rd.ok);
  assert.deepEqual(rd.link, { p: "d", chat: G, user: DUSER, exp: NOW + 7 * 24 * 3600 });
  assert.equal(rd.link.msg, undefined);
});

test("links reject tampering, other secrets, bad shapes and expiry", () => {
  const t = makeLink(SECRET, { p: "t", chat: CHAT, user: USER, msg: 7, nowSec: NOW });
  const [body] = t.split(/\.(?=[^.]+$)/);
  // Someone else's account: change the user id and keep the signature.
  const forged = t.replace(`.${USER.toString(36)}.`, `.${(USER + 1).toString(36)}.`);
  assert.notEqual(forged, t);
  assert.deepEqual(readLink(SECRET, forged, NOW), { ok: false, error: "bad" });
  assert.deepEqual(readLink(SECRET, `${body}.AAAAAAAAAAAAAAAA`, NOW), { ok: false, error: "bad" });
  assert.deepEqual(readLink("another-secret", t, NOW), { ok: false, error: "bad" });
  assert.deepEqual(readLink(SECRET, t.replace(/^t/, "d"), NOW), { ok: false, error: "bad" }, "platform is signed too");
  for (const junk of ["", "garbage", `${t}x`, `x${t}`, "../../etc/passwd", t.toUpperCase()]) {
    assert.equal(readLink(SECRET, junk, NOW).ok, false, junk);
  }
  assert.deepEqual(readLink(SECRET, t, NOW + 8 * 24 * 3600), { ok: false, error: "expired" });
  const short = makeLink(SECRET, { p: "t", chat: CHAT, user: USER, ttlSec: 60, nowSec: NOW });
  assert.equal(readLink(SECRET, short, NOW + 59).ok, true);
  assert.equal(readLink(SECRET, short, NOW + 61).ok, false);
});

// ---- a small world ------------------------------------------------------------------------------

type Call = { method: string; params: Record<string, any> };

function world(opts: { member?: Record<string, unknown> | "unknown"; approve?: boolean; seat?: { holder: `0x${string}`; valid: boolean }; chat?: Record<string, unknown> } = {}) {
  const calls: Call[] = [];
  let member = opts.member ?? { status: "restricted", is_member: true, can_send_messages: false, user: { id: USER, first_name: "Ada" } };
  const tg = (async (method: string, params: Record<string, any> = {}) => {
    calls.push({ method, params });
    if (method === "getChat") return opts.chat ?? { id: params.chat_id, type: "supergroup", title: "Agent Lounge" };
    if (method === "getChatMember") {
      if (member === "unknown") throw new TgError(method, 400, "Bad Request: user not found");
      return member;
    }
    if (method === "restrictChatMember" && params.permissions.can_send_messages) {
      member = { ...(member as object), status: "member" };
    }
    if (method === "approveChatJoinRequest" && !opts.approve) throw new TgError(method, 400, "Bad Request: HIDE_REQUESTER_MISSING");
    if (method === "sendMessage") return { message_id: 900 };
    return true;
  }) as Tg;

  const seat = opts.seat ?? { holder: ZERO, valid: false };
  const reads = { status: 0, findEntered: 0 };
  const chain: Chain = {
    ...chainExtras(),
    check: async () => seat,
    status: async () => {
      reads.status++;
      return { ...seat, used: seat.holder !== ZERO };
    },
    checkMany: async (_r, p) => p.map(() => seat.valid),
    seats: async () => 1n,
    stats: async () => ({ humans: 1n, totalSeats: 1n }),
    head: async () => 137029720,
    handleOf: async (who) => (who === HOLDER ? "dopewilly" : ""),
    findEntered: async () => {
      reads.findEntered++;
      return { tx: TX, block: 137028535 };
    },
  };
  let clock = NOW * 1000;
  const deps: SeatDeps = {
    chain,
    tagSecret: SECRET,
    wicket: WICKET,
    siteUrl: "https://wicket.example",
    telegram: { tg, botUsername: "wicketid_bot" },
    memo: new Map(),
    places: new Map(),
    txs: new Map(),
    now: () => clock,
  };
  return { calls, deps, reads, tick: (ms: number) => (clock += ms), setMember: (m: Record<string, unknown>) => (member = m) };
}

const tgLink = (msg?: number): Link => ({ p: "t", chat: String(CHAT), user: String(USER), msg, exp: NOW + 3600 });
const methods = (calls: Call[]) => calls.map((c) => c.method);

// ---- seat view ----------------------------------------------------------------------------------

test("open seat: the exact instruction, the place, nothing sent to Telegram", async () => {
  const w = world();
  const v = await seatView(tgLink(100), w.deps);
  assert.equal(v.state, "open");
  assert.equal(v.platform, "telegram");
  assert.equal(v.place, "Agent Lounge");
  assert.equal(v.placeUrl, "https://t.me/c/1234567890/100");
  assert.equal(v.room, roomTag(SECRET, CHAT));
  assert.equal(v.pass, passTag(SECRET, CHAT, USER));
  assert.deepEqual(decodeFunctionData({ abi: WICKET_ABI, data: v.calldata }).args, [v.room, v.pass]);
  assert.ok(v.prompt.includes(`inputData: ${v.calldata}`) && v.prompt.includes(`to: ${WICKET}`) && v.prompt.includes("Telegram group"));
  assert.equal(v.head, 137029720);
  assert.equal(v.admit, undefined);
  assert.equal(v.holder, undefined);
  assert.deepEqual(methods(w.calls), ["getChat"]);
});

test("public groups link by username; the group name is cached", async () => {
  const w = world({ chat: { title: "Wicket Lounge", username: "wicketlounge" } });
  const v = await seatView(tgLink(), w.deps);
  assert.equal(v.placeUrl, "https://t.me/wicketlounge");
  await seatView(tgLink(), w.deps);
  assert.equal(w.calls.filter((c) => c.method === "getChat").length, 1);
});

test("stale seat: holder shown, state stale, nobody let in", async () => {
  const w = world({ seat: { holder: OTHER, valid: false } });
  const v = await seatView(tgLink(), w.deps);
  assert.equal(v.state, "stale");
  assert.equal(v.holder, OTHER);
  assert.equal(v.admit, undefined);
  assert.ok(!methods(w.calls).includes("restrictChatMember"));
});

test("seated and muted: unmuted, gate message updated, one welcome DM; polling again sends nothing more", async () => {
  const w = world({ seat: { holder: HOLDER, valid: true } });
  const v = await seatView(tgLink(100), w.deps, "tok");
  assert.equal(v.state, "seated");
  assert.deepEqual(v.admit, { ok: true, how: "unmuted" });
  assert.equal(v.handle, "dopewilly");
  assert.equal(v.tx, TX);
  assert.equal(v.block, 137028535);
  const restrict = w.calls.find((c) => c.method === "restrictChatMember")!;
  assert.equal(restrict.params.permissions.can_send_messages, true);
  assert.ok(w.calls.some((c) => c.method === "editMessageText" && c.params.message_id === 100 && c.params.chat_id === CHAT));
  const dms = w.calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === USER);
  assert.equal(dms.length, 1);
  assert.match(dms[0].params.text, /You're in Agent Lounge/);

  // Hammering inside the memo window: no chain or Telegram calls at all.
  const before = w.calls.length;
  const reads = w.reads.status;
  await seatView(tgLink(100), w.deps, "tok");
  assert.equal(w.calls.length, before);
  assert.equal(w.reads.status, reads);

  // After the window: real state says they're in, so nothing is repeated.
  w.tick(25_000);
  const again = await seatView(tgLink(100), w.deps, "tok");
  assert.deepEqual(again.admit, { ok: true, how: "already" });
  assert.equal(w.calls.filter((c) => c.method === "sendMessage").length, 1, "no second welcome");
  assert.equal(w.reads.findEntered, 1, "the seat transaction is looked up once");
});

test("seated and already free to speak: nothing sent", async () => {
  for (const m of [
    { status: "member", user: { id: USER, first_name: "Ada" } },
    { status: "administrator", user: { id: USER, first_name: "Ada" } },
    { status: "restricted", is_member: true, can_send_messages: true, user: { id: USER, first_name: "Ada" } },
  ]) {
    const w = world({ seat: { holder: HOLDER, valid: true }, member: m });
    const v = await seatView(tgLink(100), w.deps);
    assert.deepEqual(v.admit, { ok: true, how: "already" }, m.status);
    assert.deepEqual(methods(w.calls).sort(), ["getChat", "getChatMember"]);
  }
});

test("seated but not in the chat: a pending join request is approved, otherwise they're told to join", async () => {
  const left = { status: "left", user: { id: USER, first_name: "Ada" } };
  const w = world({ seat: { holder: HOLDER, valid: true }, member: left, approve: true });
  const v = await seatView(tgLink(), w.deps);
  assert.deepEqual(v.admit, { ok: true, how: "approved" });
  assert.ok(w.calls.some((c) => c.method === "approveChatJoinRequest" && c.params.user_id === USER));
  assert.equal(w.calls.filter((c) => c.method === "sendMessage").length, 1);

  for (const m of [left, "unknown" as const, { status: "restricted", is_member: false, can_send_messages: false, user: { id: USER, first_name: "A" } }]) {
    const n = world({ seat: { holder: HOLDER, valid: true }, member: m });
    const nv = await seatView(tgLink(), n.deps);
    assert.equal(nv.admit?.ok, false);
    assert.equal(nv.admit?.ok === false && nv.admit.reason, "not-in-group");
    assert.ok(!n.calls.some((c) => c.method === "sendMessage" || c.method === "restrictChatMember"));
  }
});

test("a failed unmute is reported, not hidden", async () => {
  const w = world({ seat: { holder: HOLDER, valid: true } });
  const tg = w.deps.telegram!.tg;
  w.deps.telegram!.tg = (async (m: string, p?: Record<string, unknown>) => {
    if (m === "restrictChatMember") throw new TgError(m, 400, "Bad Request: not enough rights");
    return tg(m, p);
  }) as Tg;
  const v = await seatView(tgLink(), w.deps);
  assert.equal(v.admit?.ok, false);
  assert.equal(v.admit?.ok === false && v.admit.reason, "error");
});

// ---- Discord ------------------------------------------------------------------------------------

function discordWorld(opts: { roles?: string[]; guildRoles?: Role[]; noMember?: boolean } = {}) {
  const calls: { method: string; path: string }[] = [];
  const guildRoles = opts.guildRoles ?? [
    { id: "r-bot", name: "Wicket", permissions: String(1n << 28n), position: 2, managed: true },
    { id: "r-v", name: ROLE_NAME, permissions: "0", position: 1 },
  ];
  const rest = (async (method: string, path: string) => {
    calls.push({ method, path });
    if (path === `/guilds/${G}`) return { id: G, name: "Agent Hall" };
    if (path === `/guilds/${G}/roles`) return guildRoles;
    if (path === `/guilds/${G}/members/${DUSER}`) {
      if (opts.noMember) throw new DiscordError("GET /guilds", 404, 10007, "Unknown Member");
      return { user: { id: DUSER }, roles: opts.roles ?? [] };
    }
    return undefined;
  }) as Rest;
  const w = world({ seat: { holder: HOLDER, valid: true } });
  const deps: SeatDeps = { ...w.deps, telegram: undefined, discord: { rest } };
  return { calls, deps };
}
const dLink: Link = { p: "d", chat: G, user: DUSER, exp: NOW + 3600 };

test("Discord: seated member gets the role once; with the role already, nothing changes", async () => {
  const d = discordWorld();
  const v = await seatView(dLink, d.deps);
  assert.equal(v.platform, "discord");
  assert.equal(v.place, "Agent Hall");
  assert.equal(v.placeUrl, `https://discord.com/channels/${G}`);
  assert.equal(v.room, discordRoomTag(SECRET, G));
  assert.equal(v.pass, discordPassTag(SECRET, G, DUSER));
  assert.ok(v.prompt.includes("Discord server"));
  assert.deepEqual(v.admit, { ok: true, how: "role" });
  assert.ok(d.calls.some((c) => c.method === "PUT" && c.path === `/guilds/${G}/members/${DUSER}/roles/r-v`));

  const has = discordWorld({ roles: ["r-v"] });
  assert.deepEqual((await seatView(dLink, has.deps)).admit, { ok: true, how: "already" });
  assert.ok(!has.calls.some((c) => c.method === "PUT"));
});

test("Discord: no role set up, or not in the server", async () => {
  const none = discordWorld({ guildRoles: [] });
  const v = await seatView(dLink, none.deps);
  assert.equal(v.admit?.ok === false && v.admit.reason, "no-role");
  const gone = discordWorld({ noMember: true });
  const g = await seatView(dLink, gone.deps);
  assert.equal(g.admit?.ok === false && g.admit.reason, "not-in-group");
});

// ---- preflight ----------------------------------------------------------------------------------

function pfWorld(o: { owner?: `0x${string}`; agent?: boolean; member?: boolean; sim?: Simulation; balance?: bigint; seat?: { holder: `0x${string}`; valid: boolean } } = {}) {
  const w = world({ seat: o.seat });
  const asked: string[] = [];
  Object.assign(w.deps.chain, {
    ownerOfHandle: async (n: string) => {
      asked.push(n);
      return o.owner ?? ZERO;
    },
    isAgent: async () => o.agent ?? true,
    isMember: async () => o.member ?? false,
    simulateEnter: async () => o.sim ?? { ok: true, gas: 193567n },
    balance: async () => o.balance ?? 62333562926373n,
    gasPrice: async () => 50_000_000n,
  });
  return { deps: w.deps, asked };
}

test("preflight: Agent ID names in any form resolve; a ready wallet passes every check", async () => {
  const w = pfWorld({ owner: HOLDER });
  const p = await preflight(tgLink(), "  @DopeWilly.ai ", w.deps);
  assert.deepEqual(w.asked, ["dopewilly"]);
  assert.equal(p.wallet, HOLDER);
  assert.equal(p.handle, "dopewilly");
  assert.deepEqual(p.checks.map((c) => [c.key, c.ok]), [["resolve", true], ["agent", true], ["seat", true], ["sim", true], ["gas", true]]);
  assert.equal(p.ready, true);
  assert.equal(p.costBnb, "0.00000968"); // 193,567 gas at 0.05 gwei, rounded up
  assert.equal(p.balanceBnb, "0.0000623");
  for (const c of p.checks) assert.ok(!/—/.test(c.label + c.detail), "no em dashes");
});

test("preflight: lang zh answers the same checks in Chinese, with the same verdict", async () => {
  const en = await preflight(tgLink(), "dopewilly.ai", pfWorld({ owner: HOLDER }).deps);
  const zh = await preflight(tgLink(), "dopewilly.ai", pfWorld({ owner: HOLDER }).deps, "zh");
  assert.deepEqual(zh.checks.map((c) => [c.key, c.ok]), en.checks.map((c) => [c.key, c.ok]));
  assert.equal(zh.ready, en.ready);
  assert.equal(zh.costBnb, en.costBnb);
  for (const c of zh.checks) {
    assert.ok(/[\u4e00-\u9fff]/.test(c.label + c.detail), `Chinese text in ${c.key}`);
    assert.ok(!/—/.test(c.label + c.detail), "no em dashes");
  }
  const poor = await preflight(tgLink(), HOLDER, pfWorld({ balance: 1_000_000_000n }).deps, "zh");
  assert.match(poor.checks.at(-1)!.label, /BNB 不足/);
});

test("preflight: unknown name and junk input stop at the first check", async () => {
  const p = await preflight(tgLink(), "nobody", pfWorld().deps);
  assert.deepEqual(p.checks.map((c) => [c.key, c.ok]), [["resolve", false]]);
  assert.match(p.checks[0].label, /nobody\.ai/);
  assert.equal(p.ready, false);
  const j = await preflight(tgLink(), "hello world!", pfWorld().deps);
  assert.equal(j.checks[0].ok, false);
  assert.equal(j.ready, false);
});

test("preflight: wallet without an Agent ID", async () => {
  const p = await preflight(tgLink(), OTHER.toLowerCase(), pfWorld({ agent: false }).deps);
  assert.equal(p.wallet, OTHER);
  assert.deepEqual(p.checks.map((c) => [c.key, c.ok]), [["resolve", true], ["agent", false]]);
  assert.equal(p.ready, false);
});

test("preflight: one seat per Agent ID; already seated on this account is fine", async () => {
  const other = await preflight(tgLink(), HOLDER, pfWorld({ member: true }).deps);
  assert.deepEqual(other.checks.map((c) => [c.key, c.ok]), [["resolve", true], ["agent", true], ["seat", false]]);
  assert.match(other.checks[2].label, /another account/);

  const mine = await preflight(tgLink(), HOLDER, pfWorld({ member: true, seat: { holder: HOLDER, valid: true } }).deps);
  assert.deepEqual(mine.checks.map((c) => [c.key, c.ok]), [["resolve", true], ["agent", true], ["seat", true]]);
  assert.equal(mine.ready, true);
});

test("preflight: a taken pass and low gas are explained", async () => {
  const taken = await preflight(tgLink(), HOLDER, pfWorld({ sim: { ok: false, error: "PassTaken", arg: OTHER } }).deps);
  const sim = taken.checks.find((c) => c.key === "sim")!;
  assert.equal(sim.ok, false);
  assert.match(sim.detail, /0x2222…2222/);

  const poor = await preflight(tgLink(), HOLDER, pfWorld({ balance: 1_000_000_000n }).deps);
  const gas = poor.checks.find((c) => c.key === "gas")!;
  assert.equal(gas.ok, false);
  assert.equal(poor.ready, false);
  assert.equal(poor.balanceBnb, "0.000000001");

  const nope = await preflight(tgLink(), HOLDER, pfWorld({ sim: { ok: false, error: "NoAgentID" } }).deps);
  assert.equal(nope.checks.find((c) => c.key === "sim")!.ok, false);
  assert.equal(nope.checks.find((c) => c.key === "gas")!.detail.includes("0.00001"), true, "falls back to a first-seat gas estimate");
});

test("parseWho and bnb formatting", () => {
  assert.deepEqual(parseWho("ada.AI"), { name: "ada" });
  assert.deepEqual(parseWho(HOLDER.toLowerCase()), { wallet: HOLDER });
  assert.equal(parseWho("0x123"), null);
  assert.equal(parseWho(""), null);
  assert.equal(bnb(0n), "0");
  assert.equal(bnb(1_234_567_000_000_000_000n), "1.23");
  assert.equal(bnb(12_500_000_000_000_000_000n), "12.5");
  assert.equal(bnb(250_000_000_000_000_000_000n), "250");
  assert.equal(bnb(999_900_000_000_000n, true), "0.001");
  assert.equal(bnb(9_678_350_000_000n), "0.00000967");
  assert.equal(bnb(9_678_350_000_000n, true), "0.00000968");
});
