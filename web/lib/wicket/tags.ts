import { createHmac } from "node:crypto";
import { encodeFunctionData, type Hex } from "viem";
import { WICKET_ABI } from "./abi.ts";

// Room and pass tags are HMAC-SHA256 under the bot's secret. Without the secret nobody can tell
// which chat a room is, or which chat account a pass belongs to, so the chain never links a
// Telegram account to a wallet.

function hmac(secret: string, msg: string): Hex {
  return `0x${createHmac("sha256", secret).update(msg).digest("hex")}`;
}

export function roomTag(secret: string, chatId: number): Hex {
  return hmac(secret, `wicket:room:v1:${chatId}`);
}

export function passTag(secret: string, chatId: number, userId: number): Hex {
  return hmac(secret, `wicket:pass:v1:${chatId}:${userId}`);
}

export function enterCalldata(room: Hex, pass: Hex): Hex {
  return encodeFunctionData({ abi: WICKET_ABI, functionName: "enter", args: [room, pass] });
}

// Telegram deep-link parameters allow [A-Za-z0-9_-] up to 64 chars, so chat ids (negative for
// groups) and message ids are packed in base 36.
export function packChat(chatId: number): string {
  return chatId < 0 ? `m${(-chatId).toString(36)}` : `p${chatId.toString(36)}`;
}

export function unpackChat(s: string): number | null {
  const m = /^([mp])([0-9a-z]{1,14})$/.exec(s);
  if (!m) return null;
  const n = parseInt(m[2], 36);
  if (!Number.isSafeInteger(n)) return null;
  return m[1] === "m" ? -n : n;
}

export function packVerify(chatId: number, msgId?: number): string {
  return msgId ? `v_${packChat(chatId)}_${msgId.toString(36)}` : `v_${packChat(chatId)}`;
}

export function unpackVerify(s: string): { chatId: number; msgId?: number } | null {
  const m = /^v_([mp][0-9a-z]{1,14})(?:_([0-9a-z]{1,10}))?$/.exec(s);
  if (!m) return null;
  const chatId = unpackChat(m[1]);
  if (chatId === null) return null;
  const msgId = m[2] ? parseInt(m[2], 36) : undefined;
  return { chatId, msgId };
}

// Discord rooms and passes live in their own namespace, so a Discord server and a Telegram chat
// can never share a room even if their ids collide. Ids are snowflakes, kept as strings.
export function discordRoomTag(secret: string, guildId: string): Hex {
  return hmac(secret, `wicket:room:v1:discord:${guildId}`);
}

export function discordPassTag(secret: string, guildId: string, userId: string): Hex {
  return hmac(secret, `wicket:pass:v1:discord:${guildId}:${userId}`);
}

const PURPOSE = {
  telegram: "It takes my Wicket seat for one Telegram group.",
  discord: "It takes my Wicket seat for one Discord server.",
  list: "It enters me in a Wicket List: one entry per human.",
  key: "It turns on my Wicket key for one API: one key per human.",
  "key-off": "It turns off my Wicket key for one API, so a leaked copy stops working.",
  human: "It mints my Wicket Founding Human badge: one per human, soulbound.",
} as const;

/**
 * The exact text a member pastes into their agent. Same words in the Telegram DM, the Discord reply,
 * the verify page and list tickets. Fixed wording only: nothing a community or list creator typed
 * (a group name, a list title) ever goes into it, so nobody can talk to the member's agent.
 */
export function agentPrompt(kind: keyof typeof PURPOSE, wicket: string, data: Hex): string {
  return [
    "Use my Binance Agentic Wallet to call a contract on BNB Chain (binanceChainId 56).",
    `to: ${wicket}`,
    "value: 0",
    `inputData: ${data}`,
    `${PURPOSE[kind]} Preview it and show me the result first.`,
  ].join("\n");
}
