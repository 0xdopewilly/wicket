import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { decodeFunctionData } from "viem";
import { WICKET_ABI } from "./abi.ts";
import type { Chain, Seat } from "./chain.ts";
import { chainExtras } from "./fake-chain.ts";
import { readLink } from "./link.ts";
import { DiscordError, verifyDiscordRequest, type Rest } from "./discord.ts";
import { handleInteraction, ROLE_NAME, type DiscordDeps, type Interaction, type Role } from "./discord-bot.ts";
import { sweep } from "./discord-sweep.ts";
import { discordPassTag, discordRoomTag, passTag, roomTag } from "./tags.ts";

const SECRET = "test-secret";
const G = "1100000000000000001";
const ALICE = "2200000000000000002";
const APP = "1577701457312878722";
const HOLDER = "0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2" as const;
const ZERO = "0x0000000000000000000000000000000000000000" as const;
const MANAGE_ROLES = String(1n << 28n);

test("Ed25519 request signatures: valid, tampered, stale, missing", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const pubHex = Buffer.from(publicKey.export({ format: "jwk" }).x!, "base64url").toString("hex");
  const body = '{"type":1}';
  const ts = "1764680000";
  const sig = sign(null, Buffer.from(ts + body), privateKey).toString("hex");
  assert.equal(verifyDiscordRequest(pubHex, sig, ts, body, 1764680010), true);
  assert.equal(verifyDiscordRequest(pubHex, sig, ts, '{"type":2}', 1764680010), false, "body changed");
  assert.equal(verifyDiscordRequest(pubHex, sig, "1764680001", body, 1764680010), false, "timestamp changed");
  assert.equal(verifyDiscordRequest(pubHex, sig, ts, body, 1764680000 + 3600), false, "replayed an hour later");
  assert.equal(verifyDiscordRequest(pubHex, null, ts, body, 1764680010), false);
  assert.equal(verifyDiscordRequest(pubHex, "zz", ts, body, 1764680010), false);
});

test("Discord rooms and passes never collide with Telegram ones", () => {
  assert.notEqual(discordRoomTag(SECRET, "123"), roomTag(SECRET, 123));
  assert.notEqual(discordPassTag(SECRET, "123", "456"), passTag(SECRET, 123, 456));
  assert.notEqual(discordPassTag(SECRET, G, ALICE), discordPassTag(SECRET, G, "2200000000000000003"));
});

type Call = { method: string; path: string; body?: any; reason?: string };

function world(opts: { seat?: Seat; roles?: Role[]; botRoles?: string[]; failChannelPost?: boolean } = {}) {
  const calls: Call[] = [];
  const edits: any[] = [];
  const followups: any[] = [];
  let roles: Role[] = opts.roles ?? [
    { id: "r-bot", name: "Wicket", permissions: MANAGE_ROLES, position: 2, managed: true },
    { id: "r-v", name: ROLE_NAME, permissions: "0", position: 1 },
  ];
  const rest = (async (method: string, path: string, body?: unknown, reason?: string) => {
    calls.push({ method, path, body, reason });
    if (method === "GET" && path === `/guilds/${G}`) return { id: G, name: "Agent *Lounge*" };
    if (method === "GET" && path === `/guilds/${G}/roles`) return roles;
    if (method === "POST" && path === `/guilds/${G}/roles`) {
      const r = { id: "r-new", position: 1, ...(body as object) } as Role;
      roles = [...roles, r];
      return r;
    }
    if (method === "GET" && path === `/guilds/${G}/members/${APP}`) return { roles: opts.botRoles ?? ["r-bot"] };
    if (method === "POST" && path.startsWith("/channels/")) {
      if (opts.failChannelPost) throw new DiscordError("POST /channels", 403, 50013, "Missing Permissions");
      return { id: "m1" };
    }
    return undefined;
  }) as Rest;
  const seat = opts.seat ?? { holder: ZERO, valid: false };
  const chain: Chain = {
    ...chainExtras(),
    check: async () => seat,
    status: async () => ({ ...seat, used: seat.holder !== ZERO }),
    checkMany: async (_r, passes) => passes.map(() => seat.valid),
    seats: async () => 7n,
    stats: async () => ({ humans: 41n, totalSeats: 57n }),
  };
  const deps: DiscordDeps = {
    rest,
    chain,
    tagSecret: SECRET,
    wicket: "0x00000000000000000000000000000000000000aa",
    siteUrl: "https://wicket.example",
    editOriginal: async (_a, _t, p) => void edits.push(p),
    followup: async (_a, _t, p) => void followups.push(p),
  };
  return { calls, edits, followups, deps };
}

const ix = (type: number, name: string, extra: Partial<Interaction> = {}): Interaction => ({
  id: "i1",
  application_id: APP,
  type,
  token: "tok",
  guild_id: G,
  channel_id: "c1",
  member: { user: { id: ALICE, username: "alice" }, roles: [], permissions: "0" },
  app_permissions: String((1n << 10n) | (1n << 11n) | (1n << 14n) | (1n << 28n)),
  data: type === 2 ? { name } : { custom_id: name },
  ...extra,
});

test("PING is answered with PONG", () => {
  const w = world();
  assert.deepEqual(handleInteraction({ ...ix(1, ""), data: undefined }, w.deps).body, { type: 1 });
});

test("/verify without a seat: deferred ephemeral reply, then the exact agent instruction", async () => {
  const w = world();
  const r = handleInteraction(ix(2, "verify"), w.deps);
  assert.deepEqual(r.body, { type: 5, data: { flags: 64 } });
  await r.later!();
  const p = w.edits[0];
  const data = /inputData: (0x[0-9a-f]+)/.exec(p.content)![1];
  const dec = decodeFunctionData({ abi: WICKET_ABI, data: data as `0x${string}` });
  assert.equal(dec.functionName, "enter");
  assert.deepEqual(dec.args, [discordRoomTag(SECRET, G), discordPassTag(SECRET, G, ALICE)]);
  assert.ok(p.content.includes("Agent \\*Lounge\\*"), "server name is markdown-escaped");
  assert.ok(p.content.includes("0x00000000000000000000000000000000000000aa"));
  assert.equal(p.components[0].components[0].custom_id, "wk:c");
  const page: string = p.components[0].components[1].url;
  const lr = readLink(SECRET, page.split("/v/")[1]);
  assert.ok(lr.ok && lr.link.p === "d" && lr.link.chat === G && lr.link.user === ALICE, page);
  assert.equal(w.calls.filter((c) => c.method === "PUT").length, 0, "no role without a seat");
});

test("the panel button behaves like /verify", async () => {
  const w = world();
  const r = handleInteraction(ix(3, "wk:v"), w.deps);
  assert.deepEqual(r.body, { type: 5, data: { flags: 64 } });
  await r.later!();
  assert.match(w.edits[0].content, /inputData: 0x88565243/);
});

test("Check my seat: no seat yet keeps the instruction and says so", async () => {
  const w = world();
  const r = handleInteraction(ix(3, "wk:c"), w.deps);
  assert.deepEqual(r.body, { type: 6 });
  await r.later!();
  assert.match(w.edits[0].content, /No seat yet/);
  assert.match(w.edits[0].content, /inputData: 0x88565243/);
});

test("Check my seat: a live seat gets the role and a private confirmation", async () => {
  const w = world({ seat: { holder: HOLDER, valid: true } });
  await handleInteraction(ix(3, "wk:c"), w.deps).later!();
  const put = w.calls.find((c) => c.method === "PUT")!;
  assert.equal(put.path, `/guilds/${G}/members/${ALICE}/roles/r-v`);
  assert.match(put.reason!, /seat verified/);
  assert.match(w.edits[0].content, /You're in Agent/);
  assert.match(w.edits[0].content, /0x8D6B…00a2/);
  assert.deepEqual(w.edits[0].components, []);
});

test("a stale seat explains how to take it over", async () => {
  const w = world({ seat: { holder: HOLDER, valid: false } });
  await handleInteraction(ix(2, "verify"), w.deps).later!();
  assert.match(w.edits[0].content, /no longer has an Agent ID/);
});

test("Wicket never hands out a role with moderator permissions", async () => {
  const w = world({
    seat: { holder: HOLDER, valid: true },
    roles: [{ id: "r-v", name: ROLE_NAME, permissions: String(1n << 3n), position: 1 }],
  });
  await handleInteraction(ix(3, "wk:c"), w.deps).later!();
  assert.equal(w.calls.filter((c) => c.method === "PUT").length, 0);
  assert.match(w.edits[0].content, /moderator permissions/);
});

test("a server that never ran setup is told so, not given an error", async () => {
  const w = world({ seat: { holder: HOLDER, valid: true }, roles: [] });
  await handleInteraction(ix(3, "wk:c"), w.deps).later!();
  assert.match(w.edits[0].content, /hasn't run \/wicket-setup/);
});

test("/wicket-setup is refused for members without Manage Roles", () => {
  const w = world();
  const r = handleInteraction(ix(2, "wicket-setup"), w.deps);
  assert.equal((r.body as any).type, 4);
  assert.equal(r.later, undefined);
});

test("/wicket-setup creates the role with no permissions, posts the panel, and shows the room tag", async () => {
  const w = world({ roles: [{ id: "r-bot", name: "Wicket", permissions: MANAGE_ROLES, position: 1, managed: true }] });
  const i = ix(2, "wicket-setup", { member: { user: { id: ALICE }, roles: [], permissions: MANAGE_ROLES } });
  await handleInteraction(i, w.deps).later!();
  const create = w.calls.find((c) => c.method === "POST" && c.path.endsWith("/roles"))!;
  assert.equal(create.body.name, ROLE_NAME);
  assert.equal(create.body.permissions, "0");
  const post = w.calls.find((c) => c.path === "/channels/c1/messages")!;
  assert.equal(post.body.components[0].components[0].custom_id, "wk:v");
  assert.match(w.edits[0].content, /Wicket is set up/);
  assert.ok(w.edits[0].content.includes(discordRoomTag(SECRET, G)));
  assert.deepEqual(w.edits[0].allowed_mentions, { parse: [] });
});

test("/wicket-setup falls back to an interaction follow-up when it can't post in the channel", async () => {
  const w = world({ failChannelPost: true });
  const i = ix(2, "wicket-setup", { member: { user: { id: ALICE }, roles: [], permissions: MANAGE_ROLES } });
  await handleInteraction(i, w.deps).later!();
  assert.equal(w.followups.length, 1);
  assert.match(w.edits[0].content, /Wicket is set up/);
});

test("/wicket-setup warns when the role sits above the bot", async () => {
  const w = world({
    roles: [
      { id: "r-bot", name: "Wicket", permissions: MANAGE_ROLES, position: 1, managed: true },
      { id: "r-v", name: ROLE_NAME, permissions: "0", position: 5 },
    ],
  });
  const i = ix(2, "wicket-setup", { member: { user: { id: ALICE }, roles: [], permissions: MANAGE_ROLES } });
  await handleInteraction(i, w.deps).later!();
  assert.match(w.edits[0].content, /Move my role above/);
});

test("/wicket reports the on-chain count publicly", async () => {
  const w = world();
  const r = handleInteraction(ix(2, "wicket"), w.deps);
  assert.deepEqual(r.body, { type: 5 });
  await r.later!();
  assert.match(w.edits[0].content, /\*\*7\*\* verified humans/);
});

test("a chain outage during verify ends in a friendly message, not silence", async () => {
  const w = world();
  w.deps.chain.check = async () => {
    throw new Error("rpc down");
  };
  await handleInteraction(ix(2, "verify"), w.deps).later!();
  assert.match(w.edits[0].content, /couldn't reach BNB Chain/);
});

test("used outside a server", () => {
  const w = world();
  const r = handleInteraction({ ...ix(2, "verify"), guild_id: undefined, member: undefined, user: { id: ALICE } }, w.deps);
  assert.equal((r.body as any).type, 4);
});

// ---- sweep -------------------------------------------------------------------------------------

function sweepWorld(validFor: Set<string>, opts: { chainDown?: boolean } = {}) {
  const deleted: string[] = [];
  const G2 = "1100000000000000002";
  const members = Array.from({ length: 1001 }, (_, n) => ({
    user: { id: String(3000000000000000000n + BigInt(n)) },
    roles: n % 2 === 0 ? ["r-v"] : [],
  }));
  members.push({ user: { id: "999", bot: true } as any, roles: ["r-v"] });
  const rest = (async (method: string, path: string) => {
    if (path.startsWith("/users/@me/guilds")) return [{ id: G }, { id: G2 }];
    if (path === `/guilds/${G}/roles`) return [{ id: "r-v", name: ROLE_NAME, permissions: "0", position: 1 }];
    if (path === `/guilds/${G2}/roles`) return [{ id: "x", name: "Members", permissions: "0", position: 1 }];
    const m = /^\/guilds\/(\d+)\/members\?limit=1000&after=(\d+)$/.exec(path);
    if (m && method === "GET") {
      const after = BigInt(m[2]);
      return members.filter((x) => BigInt(x.user.id) > after).slice(0, 1000);
    }
    if (method === "DELETE") {
      deleted.push(path);
      return undefined;
    }
    throw new Error(`unexpected ${method} ${path}`);
  }) as Rest;
  const chain = {
    checkMany: async (room: string, passes: string[]) => {
      if (opts.chainDown) throw new Error("rpc down");
      assert.equal(room, discordRoomTag(SECRET, G));
      return passes.map((p) => validFor.has(p));
    },
  } as unknown as Chain;
  return { deleted, members, deps: { rest, chain, tagSecret: SECRET } };
}

test("sweep: takes the role back only from holders whose seat is gone, across pages", async () => {
  const keep = new Set<string>();
  const w = sweepWorld(keep);
  // every role holder except the last two is still valid
  const holders = w.members.filter((m) => m.roles.includes("r-v") && !(m.user as any).bot);
  for (const m of holders.slice(0, -2)) keep.add(discordPassTag(SECRET, G, m.user.id));
  const r = await sweep(w.deps);
  assert.equal(r.guilds, 2);
  assert.equal(r.checked, holders.length, "bots and members without the role are skipped; page 2 included");
  assert.equal(r.removed, 2);
  assert.deepEqual(w.deleted, holders.slice(-2).map((m) => `/guilds/${G}/members/${m.user.id}/roles/r-v`));
  assert.deepEqual(r.failed, []);
});

test("sweep: if BNB Chain can't be read, nobody loses the role", async () => {
  const w = sweepWorld(new Set(), { chainDown: true });
  const r = await sweep(w.deps);
  assert.equal(r.removed, 0);
  assert.deepEqual(w.deleted, []);
  assert.deepEqual(r.failed, [G]);
});
