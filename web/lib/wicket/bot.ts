import type { Chain } from "./chain.ts";
import type { Tg } from "./telegram.ts";
import { esc, TgError } from "./telegram.ts";
import { enterCalldata, packChat, packVerify, passTag, roomTag, unpackChat, unpackVerify } from "./tags.ts";

// The Wicket Telegram bot. Stateless: everything it needs to know about a member comes from the
// chat (Telegram) and the seat (BNB Chain). It never asks for or stores a wallet, key, QR or code.

type User = { id: number; is_bot?: boolean; first_name: string; username?: string };
type ChatT = { id: number; type: string; title?: string };
type ChatMember = { status: string; user: User; can_restrict_members?: boolean };
type Message = { message_id: number; chat: ChatT; from?: User; text?: string };
type ChatMemberUpdated = { chat: ChatT; from: User; old_chat_member: ChatMember; new_chat_member: ChatMember };
type CallbackQuery = { id: string; from: User; data?: string; message?: Message };
export type Update = {
  update_id: number;
  message?: Message;
  chat_member?: ChatMemberUpdated;
  my_chat_member?: ChatMemberUpdated;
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
};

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

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export async function handleUpdate(u: Update, d: Deps): Promise<void> {
  try {
    if (u.my_chat_member) return await onBotStatus(u.my_chat_member, d);
    if (u.chat_member) return await onMemberStatus(u.chat_member, d);
    if (u.callback_query) return await onCallback(u.callback_query, d);
    if (u.message?.text) return await onText(u.message, d);
  } catch (e) {
    d.log?.("update failed", u.update_id, e instanceof Error ? e.message : e);
  }
}

// ---- group side ---------------------------------------------------------------------------

async function onBotStatus(ev: ChatMemberUpdated, d: Deps) {
  if (ev.chat.type !== "group" && ev.chat.type !== "supergroup") return;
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
        "Their own agent sends one transaction; nobody connects a wallet, scans a QR code or types a pairing code.\n\n" +
        "Existing members can verify too: /verify\nSeat count: /wicket",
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

  try {
    await d.tg("restrictChatMember", {
      chat_id: chat.id,
      user_id: user.id,
      permissions: MUTED,
      use_independent_chat_permissions: true,
    });
  } catch (e) {
    d.log?.("restrict failed", chat.id, e instanceof TgError ? e.description : e);
    return; // not an admin: stay quiet rather than post a gate we cannot enforce
  }

  const sent = await d.tg<Message>("sendMessage", {
    chat_id: chat.id,
    parse_mode: "HTML",
    text:
      `Welcome, ${mention(user)}. This group only admits unique humans.\n\n` +
      "Verify with your Binance Agent ID: your agent sends one transaction, then you are in.",
    reply_markup: { inline_keyboard: [[{ text: "Verify with Agent ID", url: deepLink(d, packVerify(chat.id)) }]] },
  });
  // Put the message id into the link so the welcome can be updated after verification.
  await d.tg("editMessageReplyMarkup", {
    chat_id: chat.id,
    message_id: sent.message_id,
    reply_markup: {
      inline_keyboard: [[{ text: "Verify with Agent ID", url: deepLink(d, packVerify(chat.id, sent.message_id)) }]],
    },
  }).catch(() => undefined);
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
        `Guest list on BNB Chain: <a href="https://bscscan.com/address/${d.wicket}">${short(d.wicket)}</a>`,
    });
  }
}

// ---- private chat ---------------------------------------------------------------------------

async function onText(msg: Message, d: Deps) {
  const [rawCmd, arg] = msg.text!.trim().split(/\s+/, 2);
  const cmd = rawCmd.toLowerCase().replace(new RegExp(`@${d.botUsername}$`, "i"), "");
  if (msg.chat.type === "group" || msg.chat.type === "supergroup") {
    if (cmd.startsWith("/")) await onGroupCommand(msg, cmd, d);
    return;
  }
  if (msg.chat.type !== "private" || !msg.from) return;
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

  const room = roomTag(d.tagSecret, chatId);
  const pass = passTag(d.tagSecret, chatId, user.id);
  const seat = await d.chain.check(room, pass);
  if (seat.valid) {
    await admit(user, chatId, msgId, seat.holder, title, d);
    return;
  }

  const data = enterCalldata(room, pass);
  const cb = `c:${packChat(chatId)}:${msgId ? msgId.toString(36) : ""}`;
  await d.tg("sendMessage", {
    chat_id: user.id,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text:
      `<b>Verify for ${esc(title)}</b>\n\n` +
      "<b>1.</b> Send this to your agent: Binance AI Pro, or your own agent with the Agentic Wallet skill. Developer Mode must be on.\n\n" +
      `<code>Use my Binance Agentic Wallet to call a contract on BNB Chain (binanceChainId 56).\nto: ${d.wicket}\nvalue: 0\ninputData: ${data}\nIt takes my Wicket seat for one Telegram group. Preview it and show me the result first.</code>\n\n` +
      "<b>2.</b> When your agent says the transaction is confirmed, tap <b>Check my seat</b>.\n\n" +
      "Cost: BNB gas only, under one cent. One seat per Agent ID per group. The seat stores two scrambled tags; it does not reveal your Telegram account.",
    reply_markup: {
      inline_keyboard: [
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
    const holderGone = seat.holder !== "0x0000000000000000000000000000000000000000";
    await d.tg("answerCallbackQuery", {
      callback_query_id: q.id,
      show_alert: true,
      text: holderGone
        ? "This seat's wallet no longer passes the Agent ID check."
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
  await d.tg("restrictChatMember", {
    chat_id: chatId,
    user_id: user.id,
    permissions: ALL_RIGHTS,
    use_independent_chat_permissions: true,
  }).catch((e) => d.log?.("unmute failed", chatId, e instanceof TgError ? e.description : e));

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
    "To move the seat to another Telegram account, ask your agent to call <code>leave</code> on the Wicket contract for this room, then verify again.";
  if (dmMessage) {
    await d.tg("editMessageText", { chat_id: dmMessage.chat.id, message_id: dmMessage.message_id, parse_mode: "HTML", text }).catch(() =>
      dm(d, user.id, text),
    );
  } else {
    await dm(d, user.id, text);
  }
}

// ---- helpers --------------------------------------------------------------------------------

function deepLink(d: Deps, param: string) {
  return `https://t.me/${d.botUsername}?start=${param}`;
}

function mention(u: User) {
  return `<a href="tg://user?id=${u.id}">${esc(u.first_name)}</a>`;
}

async function dm(d: Deps, userId: number, text: string) {
  await d.tg("sendMessage", { chat_id: userId, parse_mode: "HTML", disable_web_page_preview: true, text });
}
