import type { Chain } from "./chain.ts";
import type { Rest } from "./discord.ts";
import { ROLE_NAME, type Role } from "./discord-bot.ts";
import { discordPassTag, discordRoomTag } from "./tags.ts";

// Discord has no "member spoke" hook without a gateway connection, so instead of checking on
// activity (as on Telegram) Wicket re-checks every role holder on a schedule. Anyone whose seat is
// gone (left the room to verify another account, or the wallet lost its Agent ID) loses the role.
// If BNB Chain can't be read, nothing is removed.

type Member = { user: { id: string; bot?: boolean }; roles: string[] };
export type SweepResult = { guilds: number; checked: number; removed: number; failed: string[] };

export async function sweep(d: { rest: Rest; chain: Chain; tagSecret: string; log?: (...a: unknown[]) => void }): Promise<SweepResult> {
  const out: SweepResult = { guilds: 0, checked: 0, removed: 0, failed: [] };
  for await (const g of pages<{ id: string }>(d.rest, "/users/@me/guilds?limit=200", 200)) {
    out.guilds++;
    try {
      const roles = await d.rest<Role[]>("GET", `/guilds/${g.id}/roles`);
      const role = roles.find((r) => r.name === ROLE_NAME);
      if (!role) continue;
      const holders: Member[] = [];
      for await (const m of pages<Member>(d.rest, `/guilds/${g.id}/members?limit=1000`, 1000, (m) => m.user.id)) {
        if (!m.user.bot && m.roles.includes(role.id)) holders.push(m);
      }
      if (!holders.length) continue;
      const valid = await d.chain.checkMany(
        discordRoomTag(d.tagSecret, g.id),
        holders.map((m) => discordPassTag(d.tagSecret, g.id, m.user.id)),
      );
      out.checked += holders.length;
      for (const [n, m] of holders.entries()) {
        if (valid[n]) continue;
        await d.rest("DELETE", `/guilds/${g.id}/members/${m.user.id}/roles/${role.id}`, undefined, "Wicket: seat gone (moved or Agent ID no longer valid)");
        out.removed++;
      }
    } catch (e) {
      d.log?.("sweep failed", g.id, e instanceof Error ? e.message : e);
      out.failed.push(g.id);
    }
  }
  return out;
}

/** Discord's cursor pagination: `after` = the last id of the previous page. */
async function* pages<T>(rest: Rest, path: string, size: number, idOf: (t: T) => string = (t) => (t as { id: string }).id) {
  let after = "0";
  for (;;) {
    const page = await rest<T[]>("GET", `${path}&after=${after}`);
    yield* page;
    if (page.length < size) return;
    after = idOf(page[page.length - 1]);
  }
}
