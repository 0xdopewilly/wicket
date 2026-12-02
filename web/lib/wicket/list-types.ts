// Shapes of the Wicket Lists API (/api/lists/...). Types only, so client components can import
// them without pulling in server code.

export type ListMeta = { id: string; since: number; closes: number; winners: number; nonce: string; title: string; room: `0x${string}` };

export type ListEntry = {
  holder: `0x${string}`;
  /** Agent ID name of the holder, without ".ai". */
  name?: string;
  /** The handle the entrant typed into their ticket, if any. Self-declared, not proven. */
  label?: string;
  pass: `0x${string}`;
  block: number;
  time: number;
  tx: `0x${string}`;
  /** The holder still passes the Agent ID check right now. */
  valid: boolean;
};

export type DrawWinner = { rank: number; holder: `0x${string}`; name?: string; label?: string; pass: `0x${string}`; block: number; tx: `0x${string}` };

export type ListDraw =
  | { status: "pending"; closes: number }
  | { status: "done"; closeBlock: number; seedHash: `0x${string}`; seed: `0x${string}`; pool: number; winners: DrawWinner[] };

/** "taken": someone else validly holds this pass (only known when the viewer's wallet is given). */
export type MyEntry = { pass: `0x${string}`; state: "open" | "seated" | "stale" | "taken"; holder?: `0x${string}`; name?: string; tx?: `0x${string}`; block?: number };

export type ListView = {
  meta: ListMeta;
  head: number;
  /** The contract's seats(room). */
  seats: number;
  /** Current entries (valid and invalid, invalid flagged), newest first, at most 200. */
  entries: ListEntry[];
  /** All current entries. */
  total: number;
  closed: boolean;
  /** Only when meta.winners > 0. */
  draw?: ListDraw;
  /** When ?pass= is given. */
  mine?: MyEntry;
};

export type Ticket = { room: `0x${string}`; pass: `0x${string}`; label?: string; to: `0x${string}`; calldata: `0x${string}`; prompt: string };

export type ListError = { error: string; code: "bad-list" | "bad-input" | "closed" | "slow-down" | "unavailable" };
