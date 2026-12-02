import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeFunctionData } from "viem";
import { WICKET_ABI } from "./abi.ts";
import { handleUpdate, type Deps, type Update } from "./bot.ts";
import type { Chain, Seat, SeatStatus } from "./chain.ts";
import { chainExtras } from "./fake-chain.ts";
import { readLink } from "./link.ts";
import { enterCalldata, packVerify, passTag, roomTag, unpackChat, unpackVerify, packChat } from "./tags.ts";

const SECRET = "test-secret";
const CHAT = -1001234567890;
const ALICE = { id: 4242, first_name: "Alice <3" };
const WICKET = "0x00000000000000000000000000000000000000aa" as const;
const HOLDER = "0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2" as const;
const ZERO = "0x0000000000000000000000000000000000000000" as const;

type Call = { method: string; params: Record<string, any> };

function harness(seats: Map<string, Seat> = new Map(), used: Set<string> = new Set()) {
  const calls: Call[] = [];
  const reads = { status: 0 };
  let nextMsg = 100;
  const tg = (async (method: string, params: Record<string, any> = {}) => {
    calls.push({ method, params });
    if (method === "sendMessage") return { message_id: nextMsg++, chat: { id: params.chat_id, type: "x" } };
    if (method === "getChat") return { id: params.chat_id, type: "supergroup", title: "Agent Lounge" };
    if (method === "getChatMember") return { status: "restricted", user: { id: params.user_id, first_name: "x" } };
    return true;
  }) as Deps["tg"];
  const chain: Chain = {
    ...chainExtras(),
    async check(room, pass) {
      return seats.get(`${room}:${pass}`) ?? { holder: ZERO, valid: false };
    },
    async status(room, pass): Promise<SeatStatus> {
      reads.status++;
      const key = `${room}:${pass}`;
      const seat = seats.get(key) ?? { holder: ZERO, valid: false };
      return { ...seat, used: used.has(key) || seat.holder !== ZERO };
    },
    async checkMany(room, passes) {
      return passes.map((p) => seats.get(`${room}:${p}`)?.valid ?? false);
    },
    async seats() {
      return 3n;
    },
    async stats() {
      return { humans: 41n, totalSeats: 57n };
    },
  };
  let clock = 1_000_000;
  const deps: Deps = {
    tg,
    chain,
    tagSecret: SECRET,
    botUsername: "WicketGateBot",
    wicket: WICKET,
    siteUrl: "https://wicket.example",
    memo: new Map(),
    now: () => clock,
  };
  return { calls, deps, seats, used, reads, tick: (ms: number) => (clock += ms) };
}

const seatKey = (chat: number, user: number) => `${roomTag(SECRET, chat)}:${passTag(SECRET, chat, user)}`;

test("tags are deterministic, distinct per chat and per user", () => {
  assert.equal(roomTag(SECRET, CHAT), roomTag(SECRET, CHAT));
  assert.notEqual(roomTag(SECRET, CHAT), roomTag(SECRET, CHAT - 1));
  assert.notEqual(passTag(SECRET, CHAT, 1), passTag(SECRET, CHAT, 2));
  assert.notEqual(passTag(SECRET, CHAT, 1), passTag(SECRET, CHAT - 1, 1));
  assert.notEqual(roomTag("other", CHAT), roomTag(SECRET, CHAT));
  assert.match(roomTag(SECRET, CHAT), /^0x[0-9a-f]{64}$/);
});

test("enter calldata decodes back to the tags", () => {
  const room = roomTag(SECRET, CHAT);
  const pass = passTag(SECRET, CHAT, ALICE.id);
  const d = decodeFunctionData({ abi: WICKET_ABI, data: enterCalldata(room, pass) });
  assert.equal(d.functionName, "enter");
  assert.deepEqual(d.args, [room, pass]);
});

test("deep-link params round-trip and stay inside Telegram's limits", () => {
  for (const id of [CHAT, -4012345678, 99887766, -1009999999999999]) {
    assert.equal(unpackChat(packChat(id)), id);
    const p = packVerify(id, 2147483647);
    assert.ok(p.length <= 64 && /^[A-Za-z0-9_-]+$/.test(p), p);
    assert.deepEqual(unpackVerify(p), { chatId: id, msgId: 2147483647 });
  }
  assert.deepEqual(unpackVerify(packVerify(CHAT)), { chatId: CHAT, msgId: undefined });
  assert.equal(unpackVerify("v_x123"), null);
  assert.equal(unpackVerify("garbage"), null);
});

const joinUpdate = (old = "left", now = "member"): Update => ({
  update_id: 1,
  chat_member: {
    chat: { id: CHAT, type: "supergroup", title: "Agent Lounge" },
    from: ALICE,
    old_chat_member: { status: old, user: ALICE },
    new_chat_member: { status: now, user: ALICE },
  },
});

test("a new member without a seat is muted and gets a verify button", async () => {
  const h = harness();
  await handleUpdate(joinUpdate(), h.deps);
  const methods = h.calls.map((c) => c.method);
  assert.deepEqual(methods, ["restrictChatMember", "sendMessage", "editMessageReplyMarkup"]);
  assert.equal(h.calls[0].params.permissions.can_send_messages, false);
  assert.ok(h.calls[1].params.text.includes("Alice &lt;3"), "name is HTML-escaped");
  const url: string = h.calls[2].params.reply_markup.inline_keyboard[0][0].url;
  assert.equal(url, `https://t.me/WicketGateBot?start=${packVerify(CHAT, 100)}`);
});

test("a returning member with a live seat is left alone", async () => {
  const h = harness(new Map([[seatKey(CHAT, ALICE.id), { holder: HOLDER, valid: true }]]));
  await handleUpdate(joinUpdate(), h.deps);
  assert.equal(h.calls.length, 0);
});

test("a status change that is not a join does nothing", async () => {
  const h = harness();
  await handleUpdate(joinUpdate("member", "restricted"), h.deps);
  await handleUpdate(joinUpdate("member", "left"), h.deps);
  assert.equal(h.calls.length, 0);
});

test("if the bot cannot restrict, it stays quiet", async () => {
  const h = harness();
  const tg = h.deps.tg;
  h.deps.tg = (async (m: string, p?: Record<string, unknown>) => {
    if (m === "restrictChatMember") throw new Error("not enough rights");
    return tg(m, p);
  }) as Deps["tg"];
  await handleUpdate(joinUpdate(), h.deps);
  assert.deepEqual(
    h.calls.map((c) => c.method),
    [],
  );
});

test("/start with a verify link sends the agent instructions with exact calldata", async () => {
  const h = harness();
  await handleUpdate(
    { update_id: 2, message: { message_id: 1, chat: { id: ALICE.id, type: "private" }, from: ALICE, text: `/start ${packVerify(CHAT, 100)}` } },
    h.deps,
  );
  const msg = h.calls.find((c) => c.method === "sendMessage" && c.params.chat_id === ALICE.id)!;
  const data = enterCalldata(roomTag(SECRET, CHAT), passTag(SECRET, CHAT, ALICE.id));
  assert.ok(msg.params.text.includes(data));
  assert.ok(msg.params.text.includes(WICKET));
  assert.ok(msg.params.text.includes("Agent Lounge"));
  assert.ok(!/pairing code|seed|private key/i.test(msg.params.text.replace("not reveal", "")), "never asks for secrets");
  const cb = msg.params.reply_markup.inline_keyboard[1][0].callback_data as string;
  assert.ok(cb.length <= 64);
  // First row: the live verify page, as a Telegram Mini App, signed for this account and gate message.
  const page: string = msg.params.reply_markup.inline_keyboard[0][0].web_app.url;
  assert.ok(page.startsWith("https://wicket.example/v/"), page);
  const r = readLink(SECRET, page.split("/v/")[1]);
  assert.ok(r.ok);
  assert.deepEqual(r.link, { p: "t", chat: String(CHAT), user: String(ALICE.id), msg: 100, exp: r.link.exp });
});

test("/start for someone who already holds a seat admits them straight away", async () => {
  const h = harness(new Map([[seatKey(CHAT, ALICE.id), { holder: HOLDER, valid: true }]]));
  await handleUpdate(
    { update_id: 3, message: { message_id: 1, chat: { id: ALICE.id, type: "private" }, from: ALICE, text: `/start ${packVerify(CHAT, 100)}` } },
    h.deps,
  );
  const restrict = h.calls.find((c) => c.method === "restrictChatMember")!;
  assert.equal(restrict.params.permissions.can_send_messages, true);
  assert.ok(h.calls.some((c) => c.method === "editMessageText" && c.params.message_id === 100));
});

test("Check my seat: not seated shows an alert, seated unmutes and updates both messages", async () => {
  const h = harness();
  const q = (data: string): Update => ({
    update_id: 4,
    callback_query: { id: "q1", from: ALICE, data, message: { message_id: 7, chat: { id: ALICE.id, type: "private" } } },
  });
  const data = `c:${packChat(CHAT)}:${(100).toString(36)}`;
  await handleUpdate(q(data), h.deps);
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].method, "answerCallbackQuery");
  assert.equal(h.calls[0].params.show_alert, true);
  assert.match(h.calls[0].params.text, /No seat yet/);

  h.calls.length = 0;
  h.seats.set(seatKey(CHAT, ALICE.id), { holder: HOLDER, valid: true });
  await handleUpdate(q(data), h.deps);
  const methods = h.calls.map((c) => c.method);
  assert.ok(methods.includes("restrictChatMember"));
  const edits = h.calls.filter((c) => c.method === "editMessageText");
  assert.equal(edits.length, 2, "group welcome + DM");
  assert.ok(edits[1].params.text.includes("0x8D6B…00a2"));
});

test("a seat whose wallet lost its Agent ID is refused", async () => {
  const h = harness(new Map([[seatKey(CHAT, ALICE.id), { holder: HOLDER, valid: false }]]));
  await handleUpdate(
    { update_id: 5, callback_query: { id: "q", from: ALICE, data: `c:${packChat(CHAT)}:` } },
    h.deps,
  );
  assert.match(h.calls[0].params.text, /no longer has an Agent ID/);
});

test("forged callback data is ignored", async () => {
  const h = harness();
  await handleUpdate({ update_id: 6, callback_query: { id: "q", from: ALICE, data: "c:../../etc:" } }, h.deps);
  assert.deepEqual(h.calls.map((c) => c.method), ["answerCallbackQuery"]);
});

test("/wicket in a group reports on-chain counts", async () => {
  const h = harness();
  await handleUpdate(
    { update_id: 7, message: { message_id: 9, chat: { id: CHAT, type: "supergroup" }, from: ALICE, text: "/wicket@WicketGateBot" } },
    h.deps,
  );
  assert.match(h.calls[0].params.text, /<b>3<\/b> verified humans/);
  assert.match(h.calls[0].params.text, /41 Agent IDs/);
});

test("bot added without rights asks for Ban users; promoted turns on", async () => {
  const h = harness();
  const ev = (old: string, now: string, can = false): Update => ({
    update_id: 8,
    my_chat_member: {
      chat: { id: CHAT, type: "supergroup" },
      from: ALICE,
      old_chat_member: { status: old, user: { id: 1, first_name: "bot", is_bot: true } },
      new_chat_member: { status: now, user: { id: 1, first_name: "bot", is_bot: true }, can_restrict_members: can },
    },
  });
  await handleUpdate(ev("left", "member"), h.deps);
  assert.match(h.calls[0].params.text, /Ban users/);
  await handleUpdate(ev("member", "administrator", true), h.deps);
  assert.match(h.calls[1].params.text, /Wicket is on/);
  assert.equal(h.calls.length, 2);
});

test("further admin-rights edits do not repeat the announcement", async () => {
  const h = harness();
  const bot = { id: 1, first_name: "bot", is_bot: true };
  const ev = (old: ChatMemberLike, now: ChatMemberLike): Update => ({
    update_id: 9,
    my_chat_member: { chat: { id: CHAT, type: "supergroup" }, from: ALICE, old_chat_member: { ...old, user: bot }, new_chat_member: { ...now, user: bot } },
  });
  // admin with Ban users, then another permission toggled: silent
  await handleUpdate(ev({ status: "administrator", can_restrict_members: true }, { status: "administrator", can_restrict_members: true }), h.deps);
  // admin without Ban users gets another right: silent
  await handleUpdate(ev({ status: "administrator", can_restrict_members: false }, { status: "administrator", can_restrict_members: false }), h.deps);
  assert.equal(h.calls.length, 0);
  // Ban users removed: ask again
  await handleUpdate(ev({ status: "administrator", can_restrict_members: true }, { status: "administrator", can_restrict_members: false }), h.deps);
  assert.match(h.calls[0].params.text, /Ban users/);
});

type ChatMemberLike = { status: string; can_restrict_members?: boolean };

// ---- activity gate (v2: the chain remembers passes that once held a seat) ----------------------

const BOB = { id: 5151, first_name: "Bob" };
const groupMsg = (from: Record<string, any> = BOB, extra: Record<string, any> = {}): Update => ({
  update_id: 20,
  message: { message_id: 77, chat: { id: CHAT, type: "supergroup", title: "Agent Lounge" }, from: from as any, text: "gm", ...extra },
});

test("members from before Wicket (never seated) can talk; the result is cached", async () => {
  const h = harness();
  await handleUpdate(groupMsg(), h.deps);
  await handleUpdate(groupMsg(), h.deps);
  assert.equal(h.calls.length, 0);
  assert.equal(h.reads.status, 1, "second message served from the memo");
  h.tick(3 * 60_000 + 1);
  await handleUpdate(groupMsg(), h.deps);
  assert.equal(h.reads.status, 2, "re-checked after the memo expires");
});

test("a verified member with a live seat can talk", async () => {
  const h = harness(new Map([[seatKey(CHAT, BOB.id), { holder: HOLDER, valid: true }]]));
  await handleUpdate(groupMsg(), h.deps);
  assert.equal(h.calls.length, 0);
});

test("an account whose seat was moved away is muted, its message deleted, and a verify button posted", async () => {
  const h = harness(new Map(), new Set([seatKey(CHAT, BOB.id)]));
  await handleUpdate(groupMsg(), h.deps);
  const methods = h.calls.map((c) => c.method);
  assert.deepEqual(methods, ["restrictChatMember", "deleteMessage", "sendMessage", "editMessageReplyMarkup"]);
  assert.equal(h.calls[0].params.permissions.can_send_messages, false);
  assert.equal(h.calls[1].params.message_id, 77);
  assert.match(h.calls[2].params.text, /muted: the Agent ID seat behind this account was moved/);
  assert.equal(h.calls[3].params.reply_markup.inline_keyboard[0][0].url, `https://t.me/WicketGateBot?start=${packVerify(CHAT, 100)}`);
});

test("an account whose seat holder lost the Agent ID is muted too", async () => {
  const h = harness(new Map([[seatKey(CHAT, BOB.id), { holder: HOLDER, valid: false }]]));
  await handleUpdate(groupMsg(), h.deps);
  assert.equal(h.calls[0].method, "restrictChatMember");
  assert.equal(h.calls[1].method, "deleteMessage");
});

test("a group command from a swapped-out account is not answered", async () => {
  const h = harness(new Map(), new Set([seatKey(CHAT, BOB.id)]));
  await handleUpdate(groupMsg(BOB, { text: "/wicket" }), h.deps);
  assert.ok(!h.calls.some((c) => c.method === "sendMessage" && /verified human/.test(c.params.text)));
});

test("owners and admins who cannot be muted are left alone, and not re-read every message", async () => {
  const h = harness(new Map(), new Set([seatKey(CHAT, BOB.id)]));
  const tg = h.deps.tg;
  h.deps.tg = (async (m: string, p?: Record<string, unknown>) => {
    if (m === "restrictChatMember") throw new Error("can't restrict chat owner");
    return tg(m, p);
  }) as Deps["tg"];
  await handleUpdate(groupMsg(), h.deps);
  await handleUpdate(groupMsg(), h.deps);
  assert.deepEqual(h.calls.map((c) => c.method), []);
  assert.equal(h.reads.status, 1);
});

test("if BNB Chain cannot be read, nobody is punished", async () => {
  const h = harness();
  h.deps.chain.status = async () => {
    throw new Error("rpc down");
  };
  await handleUpdate(groupMsg(BOB, { text: "/verify" }), h.deps);
  assert.deepEqual(h.calls.map((c) => c.method), ["sendMessage"], "the command still works");
});

test("bots, channel posts and service messages are never checked", async () => {
  const h = harness(new Map(), new Set([seatKey(CHAT, BOB.id)]));
  await handleUpdate(groupMsg({ id: 9, first_name: "bot", is_bot: true }), h.deps);
  await handleUpdate(groupMsg(BOB, { sender_chat: { id: -100, type: "channel" } }), h.deps);
  await handleUpdate(groupMsg(BOB, { new_chat_members: [BOB], text: undefined }), h.deps);
  assert.equal(h.reads.status, 0);
  assert.equal(h.calls.length, 0);
});

test("media messages (no text) are checked too", async () => {
  const h = harness(new Map(), new Set([seatKey(CHAT, BOB.id)]));
  await handleUpdate(groupMsg(BOB, { text: undefined }), h.deps);
  assert.equal(h.calls[0].method, "restrictChatMember");
});

test("verifying again clears the memo and unmutes", async () => {
  const h = harness(new Map(), new Set([seatKey(CHAT, BOB.id)]));
  await handleUpdate(groupMsg(), h.deps);
  h.seats.set(seatKey(CHAT, BOB.id), { holder: HOLDER, valid: true });
  h.calls.length = 0;
  await handleUpdate({ update_id: 21, callback_query: { id: "q", from: BOB, data: `c:${packChat(CHAT)}:${(100).toString(36)}` } }, h.deps);
  const unmute = h.calls.find((c) => c.method === "restrictChatMember")!;
  assert.equal(unmute.params.permissions.can_send_messages, true);
  assert.equal(h.deps.memo!.has(`${CHAT}:${BOB.id}`), false);
  h.calls.length = 0;
  await handleUpdate(groupMsg(), h.deps);
  assert.equal(h.calls.length, 0, "talks freely again");
});

// ---- join requests ("Approve new members") ---------------------------------------------------

const joinRequest = (): Update => ({
  update_id: 30,
  chat_join_request: { chat: { id: CHAT, type: "supergroup", title: "Agent Lounge" }, from: BOB, user_chat_id: BOB.id, date: 0 },
});

test("a join request from a seat holder is approved straight away", async () => {
  const h = harness(new Map([[seatKey(CHAT, BOB.id), { holder: HOLDER, valid: true }]]));
  await handleUpdate(joinRequest(), h.deps);
  assert.deepEqual(h.calls.map((c) => c.method), ["approveChatJoinRequest"]);
  assert.equal(h.calls[0].params.user_id, BOB.id);
});

test("a join request without a seat gets the agent instruction by DM, and Check my seat approves it", async () => {
  const h = harness();
  await handleUpdate(joinRequest(), h.deps);
  assert.deepEqual(h.calls.map((c) => c.method), ["sendMessage"]);
  const msg = h.calls[0];
  assert.equal(msg.params.chat_id, BOB.id);
  assert.ok(msg.params.text.includes(enterCalldata(roomTag(SECRET, CHAT), passTag(SECRET, CHAT, BOB.id))));
  assert.ok(msg.params.text.includes("Agent Lounge"));
  const cb: string = msg.params.reply_markup.inline_keyboard[1][0].callback_data;

  h.seats.set(seatKey(CHAT, BOB.id), { holder: HOLDER, valid: true });
  h.calls.length = 0;
  await handleUpdate({ update_id: 31, callback_query: { id: "q", from: BOB, data: cb } }, h.deps);
  assert.ok(h.calls.some((c) => c.method === "approveChatJoinRequest" && c.params.user_id === BOB.id));
});

test("a stale seat (holder lost the Agent ID) tells the member how to take it over", async () => {
  const h = harness(new Map([[seatKey(CHAT, BOB.id), { holder: HOLDER, valid: false }]]));
  await handleUpdate(joinRequest(), h.deps);
  assert.match(h.calls[0].params.text, /takes the seat over/);
});
