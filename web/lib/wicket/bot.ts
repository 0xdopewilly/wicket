import type { Chain } from "./chain.ts";
import type { Tg } from "./telegram.ts";
import { esc, TgError } from "./telegram.ts";
import { linkUrl, makeLink } from "./link.ts";
import type { Admit } from "./seat-types.ts";
import { agentPrompt, enterCalldata, packChat, packVerify, passTag, roomTag, unpackChat, unpackVerify } from "./tags.ts";
import { badgeToken, badgeUrl } from "./badge.ts";

// The Wicket Telegram bot. Stateless: everything it needs to know about a member comes from the
// chat (Telegram) and the seat (BNB Chain). It never asks for or stores a wallet, key, QR or code.
//
// Three gates, all backed by the same on-chain seat:
// - join:     a new member is muted until their agent takes a seat;
// - request:  in groups that approve new members, only members with a seat are approved;
// - activity: an account that held a seat and lost it (moved to another account, or its Agent ID
//             is gone) is muted again the next time it speaks. The chain remembers every pass that
//             ever held a seat, so this needs no database.

type User = { id: number; is_bot?: boolean; first_name: string; username?: string };
type ChatT = { id: number; type: string; title?: string };
type ChatMember = { status: string; user: User; can_restrict_members?: boolean; is_member?: boolean; can_send_messages?: boolean };
type Message = {
  message_id: number;
  chat: ChatT;
  from?: User;
  sender_chat?: ChatT;
  text?: string;
  new_chat_members?: User[];
  left_chat_member?: User;
};
type ChatMemberUpdated = { chat: ChatT; from: User; old_chat_member: ChatMember; new_chat_member: ChatMember };
type ChatJoinRequest = { chat: ChatT; from: User; user_chat_id: number; date: number };
type CallbackQuery = { id: string; from: User; data?: string; message?: Message };
export type Update = {
  update_id: number;
  message?: Message;
  chat_member?: ChatMemberUpdated;
  my_chat_member?: ChatMemberUpdated;
  chat_join_request?: ChatJoinRequest;
  callback_query?: CallbackQuery;
};

export type Deps = {
  tg: Tg;
  chain: Chain;
  tagSecret: string;
  botUsername: string;
  wicket: `0x${string}`;
  siteUrl: string;
  log?: (...a: unknown[]) => void;
  /** chat:user -> time until which the member needs no re-check. Lives as long as the server instance. */
  memo?: Map<string, number>;
  now?: () => number;
};

/** How long a member who passed the activity check is trusted before the next chain read. */
export const RECHECK_MS = 3 * 60_000;
const MEMO_MAX = 20_000;

const IN = new Set(["member", "restricted", "administrator", "creator"]);
const OUT = new Set(["left", "kicked"]);
const ALL_RIGHTS = {
  can_send_messages: true,
  can_send_audios: true,
  can_send_documents: true,
  can_send_photos: true,
  can_send_videos: true,
  can_send_video_notes: true,
  can_send_voice_notes: true,
  can_send_polls: true,
  can_send_other_messages: true,
  can_add_web_page_previews: true,
  can_change_info: true,
  can_invite_users: true,
  can_pin_messages: true,
  can_manage_topics: true,
};
const MUTED = Object.fromEntries(Object.keys(ALL_RIGHTS).map((k) => [k, false]));
const ZERO = "0x0000000000000000000000000000000000000000";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const isGroup = (c: ChatT) => c.type === "group" || c.type === "supergroup";

export async function handleUpdate(u: Update, d: Deps): Promise<void> {
  try {
    if (u.my_chat_member) return await onBotStatus(u.my_chat_member, d);
    if (u.chat_member) return await onMemberStatus(u.chat_member, d);
    if (u.chat_join_request) return await onJoinRequest(u.chat_join_request, d);
    if (u.callback_query) return await onCallback(u.callback_query, d);
    if (u.message) return await onMessage(u.message, d);
  } catch (e) {
    d.log?.("update failed", u.update_id, e instanceof Error ? e.message : e);
  }
}

// ---- group side ---------------------------------------------------------------------------

async function onBotStatus(ev: ChatMemberUpdated, d: Deps) {
  if (!isGroup(ev.chat)) return;
  const now = ev.new_chat_member;
  if (OUT.has(now.status)) return;
  const before = ev.old_chat_member;
  const wasIn = IN.has(before.status);
  const couldGate = before.status === "administrator" && before.can_restrict_members === true;
  const canGate = now.status === "administrator" && now.can_restrict_members === true;
  // Telegram sends one update per rights change; only speak when the gate actually turns on or off.
  if (canGate && couldGate) return;
  if (canGate) {
    await d.tg("sendMessage", {
      chat_id: ev.chat.id,
      parse_mode: "HTML",
      text:
        "<b>Wicket is on.</b>\n\n" +
        "New members stay muted until they prove they are a unique human with a Binance Agent ID. " +
        "Their own agent sends one transaction; nobody connects a wallet, scans a QR code or types a pairing code. " +
        "An account that gives its seat away is muted again the next time it speaks.\n\n" +
        "Existing members can verify too: /verify\nSeat count: /wicket\n\n" +
        "Tip: turn on <b>Approve new members</b> and Wicket approves only people who already hold a seat.",
    });
  } else if (!wasIn || couldGate) {
    await d.tg("sendMessage", {
      chat_id: ev.chat.id,
      parse_mode: "HTML",
      text:
        "Thanks for adding <b>Wicket</b>.\n\n" +
        "Make me an admin with the <b>Ban users</b> permission so I can keep new members muted until they verify. " +
        "I never post anything else.",
    });
  }
}

async function onMemberStatus(ev: ChatMemberUpdated, d: Deps) {
  const { chat } = ev;
  const user = ev.new_chat_member.user;
  if (user.is_bot) return;
  const joined = !IN.has(ev.old_chat_member.status) && IN.has(ev.new_chat_member.status);
  if (!joined || ev.new_chat_member.status === "administrator" || ev.new_chat_member.status === "creator") return;

  const seat = await d.chain.check(roomTag(d.tagSecret, chat.id), passTag(d.tagSecret, chat.id, user.id));
  if (seat.valid) return; // returning member with a live seat: nothing to do

  if (!(await mute(chat.id, user.id, d))) return; // not an admin: stay quiet rather than post a gate we cannot enforce
  await postGate(chat.id, user, `Welcome, ${mention(user)}. This group only admits unique humans.\n\nVerify with your Binance Agent ID: your agent sends one transaction, then you are in.`, d);
}

/** Groups with "Approve new members" on: approve seat holders, send everyone else the agent instruction. */
async function onJoinRequest(req: ChatJoinRequest, d: Deps) {
  const room = roomTag(d.tagSecret, req.chat.id);
  const pass = passTag(d.tagSecret, req.chat.id, req.from.id);
  const seat = await d.chain.check(room, pass);
  if (seat.valid) {
    await d.tg("approveChatJoinRequest", { chat_id: req.chat.id, user_id: req.from.id });
    return;
  }
  await sendInstructions(req.user_chat_id, req.from.id, req.chat.id, undefined, req.chat.title ?? "the group", d, seat.holder !== ZERO);
}

/**
 * The activity gate. Returns true when the message was from an account that lost its seat; the
 * account is muted, the message removed, and a verify button posted.
 */
async function guard(msg: Message, d: Deps): Promise<boolean> {
  const u = msg.from;
  if (!u || u.is_bot || msg.sender_chat || msg.new_chat_members || msg.left_chat_member) return false;
  const key = `${msg.chat.id}:${u.id}`;
  const now = (d.now ?? Date.now)();
  if ((d.memo?.get(key) ?? 0) > now) return false;

  let st;
  try {
    st = await d.chain.status(roomTag(d.tagSecret, msg.chat.id), passTag(d.tagSecret, msg.chat.id, u.id));
  } catch (e) {
    d.log?.("status read failed", e instanceof Error ? e.message : e);
    return false; // the chain is unreachable: never punish a member for our outage
  }
  // Never verified (members from before Wicket) or verified and still valid: leave alone.
  if (!st.used || st.valid) {
    remember(d, key, now + RECHECK_MS);
    return false;
  }
  if (!(await mute(msg.chat.id, u.id, d))) {
    remember(d, key, now + RECHECK_MS); // owner or admin: cannot be muted
    return false;
  }
  await d.tg("deleteMessage", { chat_id: msg.chat.id, message_id: msg.message_id }).catch(() => undefined);
  await postGate(
    msg.chat.id,
    u,
    `${mention(u)} is muted: the Agent ID seat behind this account was moved to another account or no longer passes the check.\n\nVerify again to speak.`,
    d,
  );
  return true;
}

async function onGroupCommand(msg: Message, cmd: string, d: Deps) {
  const chat = msg.chat;
  if (cmd === "/verify") {
    await d.tg("sendMessage", {
      chat_id: chat.id,
      parse_mode: "HTML",
      text: "Prove you are a unique human in this group with your Binance Agent ID. One transaction from your agent; no wallet connection.",
      reply_markup: { inline_keyboard: [[{ text: "Verify with Agent ID", url: deepLink(d, packVerify(chat.id)) }]] },
    });
    return;
  }
  if (cmd === "/wicket" || cmd === "/status") {
    const room = roomTag(d.tagSecret, chat.id);
    const [seats, stats] = await Promise.all([d.chain.seats(room), d.chain.stats()]);
    await d.tg("sendMessage", {
      chat_id: chat.id,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      text:
        `<b>${seats}</b> verified human${seats === 1n ? "" : "s"} in this group, each backed by a different Agent ID.\n` +
        `${stats.humans} Agent IDs have taken a Wicket seat so far.\n\n` +
        `Guest list on BNB Chain: <a href="https://bscscan.com/address/${d.wicket}">${short(d.wicket)}</a>\n` +
        `Live badge for your site or README: <a href="${badgeUrl(d.siteUrl, "tg", badgeToken(d.tagSecret, "t", chat.id))}">badge</a>`,
    });
  }
}

// ---- messages -------------------------------------------------------------------------------

async function onMessage(msg: Message, d: Deps) {
  if (isGroup(msg.chat)) {
    if (await guard(msg, d)) return;
    if (msg.text?.startsWith("/")) await onGroupCommand(msg, command(msg.text, d)[0], d);
    return;
  }
  if (msg.chat.type !== "private" || !msg.from || !msg.text) return;
  const [cmd, arg] = command(msg.text, d);
  if (cmd === "/start" && arg) {
    const v = unpackVerify(arg);
    if (v) return await startVerify(msg.from, v.chatId, v.msgId, d);
  }
  await d.tg("sendMessage", {
    chat_id: msg.chat.id,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text:
      "<b>Wicket</b> keeps a Telegram group to one account per human.\n\n" +
      "Members prove it with a Binance Agent ID: their own agent sends one transaction that takes a seat on BNB Chain. " +
      "Wicket never asks for a wallet connection, QR code, pairing code, seed phrase or key, and nothing on-chain links a Telegram account to a wallet.\n\n" +
      "Add me to a group and make me an admin with the <b>Ban users</b> permission.",
    reply_markup: {
      inline_keyboard: [
        [{ text: "Add Wicket to a group", url: `https://t.me/${d.botUsername}?startgroup=wicket&admin=restrict_members+delete_messages+invite_users` }],
        [{ text: "How it works", url: `${d.siteUrl}/#how` }],
      ],
    },
  });
}

function command(text: string, d: Deps): [string, string | undefined] {
  const [raw, arg] = text.trim().split(/\s+/, 2);
  return [raw.toLowerCase().replace(new RegExp(`@${d.botUsername}$`, "i"), ""), arg];
}

// ---- private chat ---------------------------------------------------------------------------

async function startVerify(user: User, chatId: number, msgId: number | undefined, d: Deps) {
  let title = "the group";
  try {
    const chat = await d.tg<ChatT>("getChat", { chat_id: chatId });
    title = chat.title ?? title;
  } catch {
    await dm(d, user.id, "I can't find that group. Ask an admin to add Wicket again.");
    return;
  }
  const member = await d.tg<ChatMember>("getChatMember", { chat_id: chatId, user_id: user.id }).catch(() => null);
  if (member && OUT.has(member.status)) {
    await dm(d, user.id, `Join <b>${esc(title)}</b> first, then tap Verify again.`);
    return;
  }

  const seat = await d.chain.check(roomTag(d.tagSecret, chatId), passTag(d.tagSecret, chatId, user.id));
  if (seat.valid) {
    await admit(user, chatId, msgId, seat.holder, title, d);
    return;
  }
  await sendInstructions(user.id, user.id, chatId, msgId, title, d, seat.holder !== ZERO);
}

async function sendInstructions(
  to: number,
  userId: number,
  chatId: number,
  msgId: number | undefined,
  title: string,
  d: Deps,
  stale: boolean,
) {
  const data = enterCalldata(roomTag(d.tagSecret, chatId), passTag(d.tagSecret, chatId, userId));
  const cb = `c:${packChat(chatId)}:${msgId ? msgId.toString(36) : ""}`;
  const page = linkUrl(d.siteUrl, makeLink(d.tagSecret, { p: "t", chat: chatId, user: userId, msg: msgId }));
  await d.tg("sendMessage", {
    chat_id: to,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text:
      `<b>Verify for ${esc(title)}</b>\n\n` +
      (stale ? "The wallet that held this account's seat no longer has an Agent ID. Send this from the wallet that has your Agent ID now; it takes the seat over.\n\n" : "") +
      "<b>1.</b> Send this to your agent: Binance AI Pro, or your own agent with the Agentic Wallet skill. Developer Mode must be on.\n\n" +
      `<code>${esc(agentPrompt("telegram", d.wicket, data))}</code>\n\n` +
      "<b>2.</b> Open the <b>live verify page</b> and leave it open: it lets you in the moment your seat lands. Or tap <b>Check my seat</b> when your agent says the transaction is confirmed.\n\n" +
      "Cost: BNB gas only, about one cent. One seat per Agent ID per group. The seat stores two scrambled tags; it does not reveal your Telegram account.",
    reply_markup: {
      inline_keyboard: [
        [{ text: "Open live verify page", web_app: { url: page } }],
        [{ text: "Check my seat", callback_data: cb }],
        [
          { text: "No Agent ID yet?", url: `${d.siteUrl}/#agent-id` },
          { text: "How it works", url: `${d.siteUrl}/#how` },
        ],
      ],
    },
  });
}

async function onCallback(q: CallbackQuery, d: Deps) {
  const m = /^c:([mp][0-9a-z]{1,14}):([0-9a-z]{0,10})$/.exec(q.data ?? "");
  const chatId = m ? unpackChat(m[1]) : null;
  if (!m || chatId === null) {
    await d.tg("answerCallbackQuery", { callback_query_id: q.id });
    return;
  }
  const msgId = m[2] ? parseInt(m[2], 36) : undefined;
  const seat = await d.chain.check(roomTag(d.tagSecret, chatId), passTag(d.tagSecret, chatId, q.from.id));
  if (!seat.valid) {
    await d.tg("answerCallbackQuery", {
      callback_query_id: q.id,
      show_alert: true,
      text:
        seat.holder !== ZERO
          ? "The wallet holding this seat no longer has an Agent ID. Send the instruction from the wallet that has your Agent ID now."
          : "No seat yet. If your agent just sent it, wait a few seconds and tap again.",
    });
    return;
  }
  await d.tg("answerCallbackQuery", { callback_query_id: q.id, text: "Seat found. You're in." });
  let title = "the group";
  try {
    title = (await d.tg<ChatT>("getChat", { chat_id: chatId })).title ?? title;
  } catch {}
  await admit(q.from, chatId, msgId, seat.holder, title, d, q.message);
}

async function admit(
  user: User,
  chatId: number,
  msgId: number | undefined,
  holder: string,
  title: string,
  d: Deps,
  dmMessage?: Message,
) {
  // A pending join request (groups that approve new members) is approved; otherwise this is a no-op.
  await d.tg("approveChatJoinRequest", { chat_id: chatId, user_id: user.id }).catch(() => undefined);
  await unmute(chatId, user.id, d);
  await welcome(user, chatId, msgId, holder, title, d, dmMessage);
}

/**
 * Let a seated member in from outside a Telegram update (the live verify page). Decided from the
 * member's real state in the chat, so calling it again never repeats the welcome:
 * already free to speak -> "already"; muted -> unmuted and welcomed; not in the chat -> a pending
 * join request is approved, otherwise they are told to join.
 */
export async function admitById(
  chatId: number,
  userId: number,
  msgId: number | undefined,
  holder: string,
  title: string,
  d: Deps,
): Promise<Admit> {
  let member: ChatMember | null = null;
  try {
    member = await d.tg<ChatMember>("getChatMember", { chat_id: chatId, user_id: userId });
  } catch (e) {
    if (!(e instanceof TgError) || e.code !== 400) {
      d.log?.("getChatMember failed", chatId, e instanceof TgError ? e.description : e);
      return { ok: false, reason: "error", message: "Wicket couldn't reach Telegram just now. It will try again in a moment." };
    }
    // 400 "user not found": never in this chat.
  }
  const user = member?.user ?? { id: userId, first_name: "A member" };
  const inChat = member !== null && IN.has(member.status) && !(member.status === "restricted" && member.is_member === false);

  if (inChat && (member!.status !== "restricted" || member!.can_send_messages === true)) {
    d.memo?.delete(`${chatId}:${userId}`);
    return { ok: true, how: "already" };
  }
  if (inChat) {
    if (!(await unmute(chatId, userId, d))) {
      return {
        ok: false,
        reason: "error",
        message: `Your seat is on BNB Chain, but Wicket couldn't unmute you in ${title}. Ask an admin to check that Wicket is still an admin with the Ban users permission.`,
      };
    }
    await welcome(user, chatId, msgId, holder, title, d);
    return { ok: true, how: "unmuted" };
  }
  try {
    await d.tg("approveChatJoinRequest", { chat_id: chatId, user_id: userId });
  } catch {
    return { ok: false, reason: "not-in-group", message: `Your seat is ready. Join ${title} and Wicket lets you straight in.` };
  }
  await welcome(user, chatId, msgId, holder, title, d);
  return { ok: true, how: "approved" };
}

async function unmute(chatId: number, userId: number, d: Deps): Promise<boolean> {
  d.memo?.delete(`${chatId}:${userId}`);
  try {
    await d.tg("restrictChatMember", { chat_id: chatId, user_id: userId, permissions: ALL_RIGHTS, use_independent_chat_permissions: true });
    return true;
  } catch (e) {
    d.log?.("unmute failed", chatId, e instanceof TgError ? e.description : e);
    return false;
  }
}

async function welcome(user: User, chatId: number, msgId: number | undefined, holder: string, title: string, d: Deps, dmMessage?: Message) {
  if (msgId) {
    await d.tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      parse_mode: "HTML",
      text: `${mention(user)} is verified: a unique human with an Agent ID.`,
    }).catch(() => undefined);
  }
  const text =
    `<b>You're in ${esc(title)}.</b>\n\n` +
    `Your seat is held by your Agentic Wallet ${short(holder)} on BNB Chain. Only you see this; the group just sees that you are verified.\n\n` +
    "To move the seat to another Telegram account, ask your agent to call <code>leave</code> on the Wicket contract for this room, then verify the new account. " +
    "This account is muted again the next time it speaks.";
  if (dmMessage) {
    await d.tg("editMessageText", { chat_id: dmMessage.chat.id, message_id: dmMessage.message_id, parse_mode: "HTML", text }).catch(() =>
      dm(d, user.id, text),
    );
  } else {
    await dm(d, user.id, text).catch((e) => d.log?.("welcome DM failed", e instanceof TgError ? e.description : e));
  }
}

// ---- helpers --------------------------------------------------------------------------------

async function mute(chatId: number, userId: number, d: Deps): Promise<boolean> {
  try {
    await d.tg("restrictChatMember", { chat_id: chatId, user_id: userId, permissions: MUTED, use_independent_chat_permissions: true });
    return true;
  } catch (e) {
    d.log?.("restrict failed", chatId, e instanceof TgError ? e.description : e);
    return false;
  }
}

/** Post a gate message with a Verify button whose deep link carries the message id, so it can be updated later. */
async function postGate(chatId: number, user: User, text: string, d: Deps) {
  const sent = await d.tg<Message>("sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    text,
    reply_markup: { inline_keyboard: [[{ text: "Verify with Agent ID", url: deepLink(d, packVerify(chatId)) }]] },
  });
  await d.tg("editMessageReplyMarkup", {
    chat_id: chatId,
    message_id: sent.message_id,
    reply_markup: {
      inline_keyboard: [[{ text: "Verify with Agent ID", url: deepLink(d, packVerify(chatId, sent.message_id)) }]],
    },
  }).catch(() => undefined);
}

function remember(d: Deps, key: string, until: number) {
  if (!d.memo) return;
  if (d.memo.size >= MEMO_MAX) d.memo.clear();
  d.memo.set(key, until);
}

function deepLink(d: Deps, param: string) {
  return `https://t.me/${d.botUsername}?start=${param}`;
}

function mention(u: User) {
  return `<a href="tg://user?id=${u.id}">${esc(u.first_name)}</a>`;
}

async function dm(d: Deps, userId: number, text: string) {
  await d.tg("sendMessage", { chat_id: userId, parse_mode: "HTML", disable_web_page_preview: true, text });
}
