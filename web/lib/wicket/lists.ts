import { randomBytes } from "node:crypto";
import { encodePacked, keccak256, toBytes, type Hex } from "viem";
import type { ListMeta } from "./list-types.ts";

// Wicket Lists: "one entry per human" lists anyone can share (an X giveaway, a WhatsApp community,
// an allowlist). There is no database. Everything about a list lives in its id, and its entries
// are seats on the same Wicket contract: one seat per Agent ID per room is the uniqueness rule.
//
// - id   = base64url("1|since|closes|winners|nonce|title"), numbers in base 36.
// - room = keccak256("wicket:list:v1:" + id). Public on purpose, so any contract can gate on
//          isMember(room, wallet). It can't collide with Telegram or Discord rooms, which are
//          HMACs under the bot's secret.
// - pass = [label length][label, up to 15 ASCII chars][zero padding][16 random bytes]. The label is
//          an optional handle the entrant types; the random tail makes a pass unguessable, so
//          nobody can take someone else's entry before them.

export const TITLE_MAX = 60;
export const WINNERS_MAX = 20;
export const LABEL_MAX = 15;

const NUM = /^(0|[1-9a-z][0-9a-z]{0,11})$/;
const NONCE = /^[0-9a-z]{8}$/;
const LABEL = /^[A-Za-z0-9_.]{1,15}$/;
// Control characters, line/paragraph separators, bidi overrides and invisible joiners/marks:
// anything that could hide or reorder text in a title shown to other people.
const BAD_TITLE = /[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/u;

export type ListFields = Omit<ListMeta, "id" | "room">;

export function titleError(title: string): string | null {
  if (title !== title.trim()) return "The title can't start or end with spaces.";
  const n = [...title].length;
  if (n < 1) return "Give the list a title.";
  if (n > TITLE_MAX) return `Keep the title to ${TITLE_MAX} characters.`;
  if (BAD_TITLE.test(title)) return "The title has hidden or control characters. Use plain text.";
  return null;
}

export function newNonce(): string {
  const b = randomBytes(8);
  return Array.from(b, (x) => "0123456789abcdefghijklmnopqrstuvwxyz"[x % 36]).join("");
}

function fieldsError(f: ListFields): string | null {
  if (!Number.isSafeInteger(f.since) || f.since < 0) return "bad since";
  if (!Number.isSafeInteger(f.closes) || f.closes < 0) return "bad closes";
  if (!Number.isInteger(f.winners) || f.winners < 0 || f.winners > WINNERS_MAX) return "bad winners";
  if (f.winners > 0 && f.closes === 0) return "a draw needs a closing time";
  if (!NONCE.test(f.nonce)) return "bad nonce";
  return titleError(f.title);
}

export function listId(f: ListFields): string {
  const err = fieldsError(f);
  if (err) throw new Error(err);
  const raw = `1|${f.since.toString(36)}|${f.closes.toString(36)}|${f.winners.toString(36)}|${f.nonce}|${f.title}`;
  return Buffer.from(raw, "utf8").toString("base64url");
}

export function listRoom(id: string): Hex {
  return keccak256(toBytes(`wicket:list:v1:${id}`));
}

/** Strict: anything that doesn't re-encode to exactly the same id is rejected. */
export function readList(id: string): ListMeta | null {
  if (typeof id !== "string" || id.length < 8 || id.length > 400 || !/^[A-Za-z0-9_-]+$/.test(id)) return null;
  const raw = Buffer.from(id, "base64url").toString("utf8");
  const parts = raw.split("|");
  if (parts.length < 6 || parts[0] !== "1") return null;
  const [, s, c, w, nonce] = parts;
  const title = parts.slice(5).join("|");
  if (!NUM.test(s) || !NUM.test(c) || !NUM.test(w)) return null;
  const f: ListFields = { since: parseInt(s, 36), closes: parseInt(c, 36), winners: parseInt(w, 36), nonce, title };
  if (fieldsError(f)) return null;
  let again: string;
  try {
    again = listId(f);
  } catch {
    return null;
  }
  if (again !== id) return null;
  return { id, ...f, room: listRoom(id) };
}

// ---- passes -------------------------------------------------------------------------------------

/** Normalise what an entrant typed as their label: "@Ada_99" → "Ada_99". "" means no label. */
export function cleanLabel(input: string | null | undefined): { ok: true; label?: string } | { ok: false } {
  const s = (input ?? "").trim().replace(/^@/, "");
  if (!s) return { ok: true };
  return LABEL.test(s) ? { ok: true, label: s } : { ok: false };
}

export function packPass(label: string | undefined, tail: Uint8Array = randomBytes(16)): Hex {
  if (label !== undefined && !LABEL.test(label)) throw new Error("bad label");
  if (tail.length !== 16) throw new Error("tail must be 16 bytes");
  const b = new Uint8Array(32);
  const l = label ?? "";
  b[0] = l.length;
  for (let i = 0; i < l.length; i++) b[1 + i] = l.charCodeAt(i);
  b.set(tail, 16);
  return `0x${Buffer.from(b).toString("hex")}`;
}

/** The label inside a pass, only if the pass is laid out exactly as packPass writes it. */
export function passLabel(pass: string): string | undefined {
  if (!/^0x[0-9a-fA-F]{64}$/.test(pass)) return undefined;
  const b = Buffer.from(pass.slice(2), "hex");
  const n = b[0];
  if (n === 0 || n > LABEL_MAX) return undefined;
  for (let i = n + 1; i < 16; i++) if (b[i] !== 0) return undefined;
  const label = b.subarray(1, 1 + n).toString("latin1");
  return LABEL.test(label) ? label : undefined;
}

export const isPass = (s: unknown): s is Hex => typeof s === "string" && /^0x[0-9a-fA-F]{64}$/.test(s);

// ---- entries --------------------------------------------------------------------------------------

export type SeatLog = { name: "Entered" | "Left"; block: number; logIndex: number; tx: Hex; holder: `0x${string}`; pass: Hex };
export type Seat = { holder: `0x${string}`; pass: Hex; block: number; logIndex: number; tx: Hex };

const byOrder = (a: { block: number; logIndex: number }, b: { block: number; logIndex: number }) => a.block - b.block || a.logIndex - b.logIndex;

/**
 * Replay a room's Entered/Left events (any order in, chain order applied) into the seats standing
 * at the end, oldest first. Only events before `before` count when it is given. A takeover is a
 * Left then an Entered for the same pass in one transaction, so it falls out naturally.
 */
export function foldSeats(logs: SeatLog[], before = Infinity): Seat[] {
  const live = new Map<string, Seat>();
  for (const l of [...logs].sort(byOrder)) {
    if (l.block >= before) break;
    const key = l.pass.toLowerCase();
    if (l.name === "Entered") {
      live.delete(key); // re-insert so Map order follows the latest entry
      live.set(key, { holder: l.holder, pass: l.pass, block: l.block, logIndex: l.logIndex, tx: l.tx });
    } else if (live.get(key)?.holder.toLowerCase() === l.holder.toLowerCase()) {
      live.delete(key);
    }
  }
  return [...live.values()].sort(byOrder);
}

// ---- the draw -------------------------------------------------------------------------------------

export function drawSeed(seedHash: Hex, room: Hex): Hex {
  return keccak256(encodePacked(["bytes32", "bytes32"], [seedHash, room]));
}

/**
 * Provably fair draw. Anyone can re-run it from public data:
 *   seed = keccak256(abi.encodePacked(seedHash, room))
 *   for i in 0..k-1: idx = uint256(keccak256(abi.encodePacked(seed, uint256(i)))) % remaining.length
 *                    winner i = remaining[idx]; remove it (order kept)
 * `pool` must be in chain order (block, then log index), as foldSeats returns it.
 */
export function drawWinners<T>(pool: readonly T[], seedHash: Hex, room: Hex, k: number): T[] {
  const seed = drawSeed(seedHash, room);
  const remaining = [...pool];
  const out: T[] = [];
  for (let i = 0; i < Math.min(k, pool.length); i++) {
    const r = BigInt(keccak256(encodePacked(["bytes32", "uint256"], [seed, BigInt(i)])));
    const idx = Number(r % BigInt(remaining.length));
    out.push(remaining.splice(idx, 1)[0]);
  }
  return out;
}

/**
 * The first block in [lo, hi] whose timestamp is after `closes`, by binary search; null when even
 * `hi` isn't past it yet. Block times only go up, which is all this needs.
 */
export async function findCloseBlock(closes: number, lo: number, hi: number, time: (n: number) => Promise<number>): Promise<number | null> {
  if (hi < lo) return null;
  if ((await time(hi)) <= closes) return null;
  if ((await time(lo)) > closes) return lo;
  // Invariant: time(lo) <= closes < time(hi).
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if ((await time(mid)) > closes) hi = mid;
    else lo = mid;
  }
  return hi;
}
