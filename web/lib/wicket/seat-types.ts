// Shapes the live verify page (/v/<token>) reads from /api/v/<token> and /api/v/<token>/check.
// Types only, so client components can import them without pulling in server code.

export type Platform = "telegram" | "discord";

export type Admit =
  | { ok: true; how: "unmuted" | "approved" | "role" | "already" }
  | { ok: false; reason: "not-in-group" | "no-role" | "error"; message: string };

export type SeatView = {
  platform: Platform;
  /** Group or server name ("the group" / "this server" when it can't be read). */
  place: string;
  /** Telegram: public t.me link or t.me/c link for supergroups; Discord: the server. */
  placeUrl?: string;
  room: `0x${string}`;
  pass: `0x${string}`;
  /** The Wicket contract. */
  to: `0x${string}`;
  calldata: `0x${string}`;
  /** Exact text to paste into the agent, same wording as the DM / Discord instruction. */
  prompt: string;
  /** stale = a holder is set but no longer passes the Agent ID check (a new enter takes it over). Left seats are "open". */
  state: "open" | "stale" | "seated";
  holder?: `0x${string}`;
  /** Agent ID name of the holder, WITHOUT the ".ai" suffix (e.g. "dopewilly"). */
  handle?: string;
  tx?: `0x${string}`;
  block?: number;
  /** Only when seated. */
  admit?: Admit;
  /** Latest block read. */
  head: number;
  /** Link expiry, unix seconds. */
  exp: number;
};

export type Check = { key: "resolve" | "agent" | "seat" | "gas" | "sim"; ok: boolean; label: string; detail: string };

export type Preflight = {
  wallet?: `0x${string}`;
  /** Agent ID name without ".ai". */
  handle?: string;
  ready: boolean;
  checks: Check[];
  costBnb?: string;
  balanceBnb?: string;
};

/** Error body of the API routes (400 bad link, 410 expired, 429 too fast, 503 platform not configured). */
export type ApiError = { error: string; code: "bad-link" | "expired" | "slow-down" | "unavailable" | "bad-input" };
