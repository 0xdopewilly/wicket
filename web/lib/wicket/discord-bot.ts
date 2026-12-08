import type { Chain } from "./chain.ts";
import { DiscordError, type Rest } from "./discord.ts";
import { linkUrl, makeLink } from "./link.ts";
import type { Admit } from "./seat-types.ts";
import { agentPrompt, discordPassTag, discordRoomTag, enterCalldata } from "./tags.ts";
import { badgeToken, badgeUrl } from "./badge.ts";

// The Wicket Discord app. HTTP interactions only (no gateway connection), stateless like the
// Telegram bot: a verified member gets the "Wicket Verified" role, and a scheduled sweep takes the
// role back from any account whose seat is gone (see discord-sweep.ts).

export const ROLE_NAME = "Wicket Verified";
export const ROLE_COLOR = 0xf0b90b;
const EPHEMERAL = 64;
const ZERO = "0x0000000000000000000000000000000000000000";

const bit = (n: number) => 1n << BigInt(n);
const PERM = {
  ADMINISTRATOR: bit(3),
  VIEW_CHANNEL: bit(10),
  SEND_MESSAGES: bit(11),
  EMBED_LINKS: bit(14),
  MANAGE_ROLES: bit(28),
};
/** A role carrying any of these must never be handed out for holding an Agent ID. */
const ELEVATED = [1, 2, 3, 4, 5, 13, 17, 27, 28, 29, 30, 33, 34, 40].reduce((m, n) => m | bit(n), 0n);

type DUser = { id: string; username?: string; global_name?: string | null; bot?: boolean };
type DMember = { user: DUser; roles: string[]; permissions?: string };
export type Interaction = {
  id: string;
  application_id: string;
  type: number;
  token: string;
  guild_id?: string;
  channel_id?: string;
  member?: DMember;
  user?: DUser;
  app_permissions?: string;
  data?: { name?: string; custom_id?: string };
};
export type Role = { id: string; name: string; permissions: string; position: number; managed?: boolean };

export type DiscordDeps = {
  rest: Rest;
  chain: Chain;
  tagSecret: string;
  wicket: `0x${string}`;
  siteUrl: string;
  /** PATCH the deferred reply (webhooks/{app}/{token}/messages/@original). */
  editOriginal: (appId: string, token: string, payload: unknown) => Promise<void>;
  /** POST a follow-up message for this interaction. */
  followup: (appId: string, token: string, payload: unknown) => Promise<void>;
  log?: (...a: unknown[]) => void;
};

/** What to answer Discord within 3 seconds, and the slow part to run after answering. */
export type Reply = { body: unknown; later?: () => Promise<void> };

export function handleInteraction(i: Interaction, d: DiscordDeps): Reply {
  if (i.type === 1) return { body: { type: 1 } }; // PING
  const userId = i.member?.user.id ?? i.user?.id;
  if (!i.guild_id || !userId) return { body: say("Wicket works inside a server. Use it there.") };
  const g = i.guild_id;
  const action = i.type === 2 ? i.data?.name : i.type === 3 ? i.data?.custom_id : undefined;
  const edit = (p: unknown) => d.editOriginal(i.application_id, i.token, p);
  const safely = (fn: () => Promise<void>, onError: () => Promise<void>) => async () => {
    try {
      await fn();
    } catch (e) {
      d.log?.("discord", action, e instanceof Error ? e.message : e);
      await onError().catch(() => undefined);
    }
  };
  const sorry = () => edit({ content: "I couldn't reach BNB Chain or Discord just now. Try again in a minute.", components: [], embeds: [] });

  switch (action) {
    case "verify":
    case "wk:v":
      return { body: { type: 5, data: { flags: EPHEMERAL } }, later: safely(() => verify(g, userId, d, edit), sorry) };
    case "wk:c":
      return {
        body: { type: 6 },
        later: safely(
          () => checkSeat(g, userId, d, edit),
          async () => edit(await instructions(g, userId, d, "I couldn't read BNB Chain just now. Tap **Check my seat** again in a moment.")),
        ),
      };
    case "wicket":
      return { body: { type: 5 }, later: safely(() => status(g, d, edit), sorry) };
    case "wicket-setup":
      if (!canManageRoles(i.member)) return { body: say("Only members who can manage roles can set Wicket up.") };
      return { body: { type: 5, data: { flags: EPHEMERAL } }, later: safely(() => setup(i, g, d, edit), sorry) };
  }
  return { body: say("That button is from an older version of Wicket. Ask an admin to run /wicket-setup again.") };
}

// ---- actions ------------------------------------------------------------------------------------

async function verify(g: string, userId: string, d: DiscordDeps, edit: (p: unknown) => Promise<void>) {
  const seat = await d.chain.check(discordRoomTag(d.tagSecret, g), discordPassTag(d.tagSecret, g, userId));
  if (seat.valid) return void (await edit(await admitted(g, userId, seat.holder, d)));
  await edit(await instructions(g, userId, d, seat.holder !== ZERO ? STALE : undefined));
}

async function checkSeat(g: string, userId: string, d: DiscordDeps, edit: (p: unknown) => Promise<void>) {
  const seat = await d.chain.check(discordRoomTag(d.tagSecret, g), discordPassTag(d.tagSecret, g, userId));
  if (seat.valid) return void (await edit(await admitted(g, userId, seat.holder, d)));
  await edit(
    await instructions(
      g,
      userId,
      d,
      seat.holder !== ZERO ? STALE : "**No seat yet.** If your agent just sent it, wait a few seconds and tap **Check my seat** again.",
    ),
  );
}

async function status(g: string, d: DiscordDeps, edit: (p: unknown) => Promise<void>) {
  const [seats, stats] = await Promise.all([d.chain.seats(discordRoomTag(d.tagSecret, g)), d.chain.stats()]);
  await edit({
    content:
      `**${seats}** verified human${seats === 1n ? "" : "s"} in this server, each backed by a different Agent ID.\n` +
      `${stats.humans} Agent IDs have taken a Wicket seat so far.\n` +
      `Guest list on BNB Chain: <https://bscscan.com/address/${d.wicket}>\n` +
      `Live badge for your site or README: <${badgeUrl(d.siteUrl, "dc", badgeToken(d.tagSecret, "d", g))}>`,
  });
}

async function setup(i: Interaction, g: string, d: DiscordDeps, edit: (p: unknown) => Promise<void>) {
  const roles = await d.rest<Role[]>("GET", `/guilds/${g}/roles`);
  let role = roles.find((r) => r.name === ROLE_NAME);
  let created = false;
  if (!role) {
    role = await d.rest<Role>(
      "POST",
      `/guilds/${g}/roles`,
      { name: ROLE_NAME, color: ROLE_COLOR, permissions: "0", hoist: false, mentionable: false },
      "Wicket setup: role for members verified with an Agent ID",
    );
    created = true;
  }

  const notes: string[] = [];
  if (BigInt(role.permissions) & ELEVATED) {
    notes.push(`**@${ROLE_NAME} has moderator or admin permissions.** Wicket won't hand it out until you remove them; give channel access with channel permissions instead.`);
  }
  const me = await d.rest<{ roles: string[] }>("GET", `/guilds/${g}/members/${i.application_id}`).catch(() => null);
  if (me) {
    const top = Math.max(0, ...me.roles.map((id) => roles.find((r) => r.id === id)?.position ?? 0));
    if (!created && role.position >= top) {
      notes.push(`**Move my role above @${ROLE_NAME}** in Server Settings → Roles, or I can't give it out.`);
    }
  }

  const appPerms = BigInt(i.app_permissions ?? "0");
  const canPost =
    (appPerms & PERM.ADMINISTRATOR) !== 0n ||
    (appPerms & (PERM.VIEW_CHANNEL | PERM.SEND_MESSAGES | PERM.EMBED_LINKS)) === (PERM.VIEW_CHANNEL | PERM.SEND_MESSAGES | PERM.EMBED_LINKS);
  let posted = false;
  if (canPost && i.channel_id) {
    posted = await d
      .rest("POST", `/channels/${i.channel_id}/messages`, panel(d))
      .then(() => true)
      .catch(() => false);
  }
  if (!posted) {
    // Interaction follow-ups need no channel permissions.
    posted = await d
      .followup(i.application_id, i.token, panel(d))
      .then(() => true)
      .catch(() => false);
  }

  await edit({
    content: [
      posted ? "**Wicket is set up.** The verify panel is posted in this channel." : "**Role ready,** but I couldn't post the panel here.",
      `${created ? "Created" : "Using"} the role <@&${role.id}>. Members get it after their agent takes a seat on BNB Chain.`,
      ...notes,
      "",
      `**Next:** lock your channels to that role. In each channel's permissions, turn off *View Channel* for @everyone and turn it on for <@&${role.id}>. Keep this channel open so newcomers can verify.`,
      "Wicket re-checks every 15 minutes and takes the role back from any account whose seat is gone.",
      "",
      `Room tag, for contracts that check membership with \`isMember(room, wallet)\`:\n\`${discordRoomTag(d.tagSecret, g)}\``,
    ].join("\n"),
    allowed_mentions: { parse: [] },
  });
}

// ---- pieces -------------------------------------------------------------------------------------

const STALE =
  "**The wallet that held this account's seat no longer has an Agent ID.** Send the instruction below from the wallet that has your Agent ID now; it takes the seat over.";

async function admitted(g: string, userId: string, holder: string, d: DiscordDeps) {
  const title = await guildName(g, d);
  const res = await grant(g, userId, d);
  return {
    content: [
      `**You're in ${title}.**`,
      `Your seat is held by your Agentic Wallet \`${holder.slice(0, 6)}…${holder.slice(-4)}\` on BNB Chain. Only you see this; the server just sees the role.`,
      res === true ? "" : `\nYour seat is on BNB Chain, but I couldn't give you the role: ${res} Ask an admin.`,
      "\nTo move the seat to another Discord account, ask your agent to call `leave` on the Wicket contract for this server, then verify the new account. This account loses the role within 15 minutes.",
    ]
      .filter(Boolean)
      .join("\n"),
    components: [],
    embeds: [],
  };
}

/** Give the member the Wicket role. Returns true, or the reason it could not. */
export async function grant(g: string, userId: string, d: DiscordDeps): Promise<true | string> {
  const roles = await d.rest<Role[]>("GET", `/guilds/${g}/roles`);
  const role = roles.find((r) => r.name === ROLE_NAME);
  if (!role) return "this server hasn't run /wicket-setup yet.";
  if (role.managed || BigInt(role.permissions) & ELEVATED) return `@${ROLE_NAME} carries moderator permissions, so Wicket won't hand it out.`;
  try {
    await d.rest("PUT", `/guilds/${g}/members/${userId}/roles/${role.id}`, undefined, "Wicket: seat verified on BNB Chain");
    return true;
  } catch (e) {
    if (e instanceof DiscordError && e.status === 403) return `my role must sit above @${ROLE_NAME} in Server Settings → Roles.`;
    throw e;
  }
}

/**
 * Give a seated member the role from outside an interaction (the live verify page). Decided from
 * the member's real roles, so calling it again does nothing once the role is there.
 */
export async function admitDiscord(g: string, userId: string, d: DiscordDeps): Promise<Admit> {
  try {
    const member = await d.rest<DMember>("GET", `/guilds/${g}/members/${userId}`);
    const roles = await d.rest<Role[]>("GET", `/guilds/${g}/roles`);
    const role = roles.find((r) => r.name === ROLE_NAME);
    if (role && member.roles.includes(role.id)) return { ok: true, how: "already" };
    const res = await grant(g, userId, d);
    if (res === true) return { ok: true, how: "role" };
    return { ok: false, reason: "no-role", message: `Your seat is on BNB Chain, but Wicket couldn't give you the role: ${res} Ask an admin.` };
  } catch (e) {
    if (e instanceof DiscordError && e.status === 404) {
      return { ok: false, reason: "not-in-group", message: "Your seat is ready. Join the server, then open this page again or tap Verify there." };
    }
    d.log?.("discord admit", e instanceof Error ? e.message : e);
    return { ok: false, reason: "error", message: "Wicket couldn't reach Discord just now. It will try again in a moment." };
  }
}

async function instructions(g: string, userId: string, d: DiscordDeps, notice?: string) {
  const title = await guildName(g, d);
  const data = enterCalldata(discordRoomTag(d.tagSecret, g), discordPassTag(d.tagSecret, g, userId));
  return {
    content: [
      notice ? `${notice}\n` : "",
      `**Verify for ${title}**`,
      "**1.** Send this to your agent: Binance AI Pro, or your own agent with the Agentic Wallet skill. Developer Mode must be on.",
      "```",
      agentPrompt("discord", d.wicket, data),
      "```",
      "**2.** Open the **live verify page** and leave it open: it gives you the role the moment your seat lands. Or tap **Check my seat** when your agent says the transaction is confirmed.",
      "",
      "-# Cost: BNB gas only, about one cent. One seat per Agent ID per server. The seat stores two scrambled tags; it does not reveal your Discord account. Wicket never asks for a wallet connection, QR code, pairing code, seed phrase or key.",
    ]
      .filter((l, n) => n > 0 || l)
      .join("\n"),
    embeds: [],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 1, label: "Check my seat", custom_id: "wk:c" },
          { type: 2, style: 5, label: "Open live verify page", url: linkUrl(d.siteUrl, makeLink(d.tagSecret, { p: "d", chat: g, user: userId })) },
          { type: 2, style: 5, label: "No Agent ID yet?", url: `${d.siteUrl}/#agent-id` },
        ],
      },
    ],
  };
}

function panel(d: DiscordDeps) {
  return {
    embeds: [
      {
        title: "One account per human",
        description:
          "This server admits each person once. Prove it with your **Binance Agent ID**: your own agent sends one transaction on BNB Chain, then you get the role.\n\n" +
          "No wallet connection, QR code or pairing code. Nothing on-chain links your Discord account to your wallet.",
        color: ROLE_COLOR,
        footer: { text: "Wicket · guest list on BNB Chain" },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 1, label: "Verify with Agent ID", custom_id: "wk:v" },
          { type: 2, style: 5, label: "How it works", url: `${d.siteUrl}/#how` },
        ],
      },
    ],
  };
}

async function guildName(g: string, d: DiscordDeps): Promise<string> {
  const guild = await d.rest<{ name: string }>("GET", `/guilds/${g}`).catch(() => null);
  return guild?.name ? escapeMd(guild.name) : "this server";
}

function canManageRoles(m?: DMember) {
  const p = BigInt(m?.permissions ?? "0");
  return (p & (PERM.ADMINISTRATOR | PERM.MANAGE_ROLES)) !== 0n;
}

function say(content: string) {
  return { type: 4, data: { content, flags: EPHEMERAL } };
}

function escapeMd(s: string) {
  return s.replace(/([\\*_~`|>#\[\]()-])/g, "\\$1");
}
