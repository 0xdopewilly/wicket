import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeFunctionData } from "viem";
import { WICKET_ABI } from "./abi.ts";
import { handleUpdate, type Deps, type Update } from "./bot.ts";
import type { Chain, Seat } from "./chain.ts";
import { enterCalldata, packVerify, passTag, roomTag, unpackChat, unpackVerify, packChat } from "./tags.ts";

const SECRET = "test-secret";
const CHAT = -1001234567890;
const ALICE = { id: 4242, first_name: "Alice <3" };
const WICKET = "0x00000000000000000000000000000000000000aa" as const;
const HOLDER = "0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2" as const;
const ZERO = "0x0000000000000000000000000000000000000000" as const;

type Call = { method: string; params: Record<string, any> };

function harness(seats: Map<string, Seat> = new Map()) {
  const calls: Call[] = [];
  let nextMsg = 100;
  const tg = (async (method: string, params: Record<string, any> = {}) => {
    calls.push({ method, params });
    if (method === "sendMessage") return { message_id: nextMsg++, chat: { id: params.chat_id, type: "x" } };
    if (method === "getChat") return { id: params.chat_id, type: "supergroup", title: "Agent Lounge" };
    if (method === "getChatMember") return { status: "restricted", user: { id: params.user_id, first_name: "x" } };
    return true;
  }) as Deps["tg"];
  const chain: Chain = {
    async check(room, pass) {
      return seats.get(`${room}:${pass}`) ?? { holder: ZERO, valid: false };
    },
    async seats() {
      return 3n;
    },
    async stats() {
      return { humans: 41n, totalSeats: 57n };
    },
  };
  const deps: Deps = { tg, chain, tagSecret: SECRET, botUsername: "WicketGateBot", wicket: WICKET, siteUrl: "https://wicket.example" };
  return { calls, deps, seats };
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
  const cb = msg.params.reply_markup.inline_keyboard[0][0].callback_data as string;
  assert.ok(cb.length <= 64);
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
  assert.match(h.calls[0].params.text, /no longer passes/);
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
