import { createPublicClient, fallback, http, parseAbi, type Hex } from "viem";
import { bsc } from "viem/chains";
import { listsEnv } from "./lists-env.ts";
import { keyEnterCalldata, keyLeaveCalldata, keyPass, keyRoom, keyState, parseKey, type KeyState } from "./keys.ts";
import { agentPrompt } from "./tags.ts";

// Server side of Wicket Keys. Like Lists, it needs no secrets: the contract, BNB Chain RPCs and the
// site URL. Nothing is stored; a key's state is read from BNB Chain every time.

export type KeyTicket = {
  service: string;
  room: Hex;
  pass: Hex;
  /** The Wicket contract. */
  to: `0x${string}`;
  /** enter(room, pass): turns the key on. */
  calldata: Hex;
  prompt: string;
  /** leave(room): turns whichever key this Agent ID holds for the API off. */
  off: { calldata: Hex; prompt: string };
};

export type KeyStatus = {
  service: string;
  state: KeyState;
  holder?: `0x${string}`;
  /** Agent ID name of the holder, without ".ai". */
  handle?: string;
};

export function keyTicket(service: string, pass: Hex): KeyTicket {
  const { wicket } = listsEnv();
  const room = keyRoom(service);
  const calldata = keyEnterCalldata(room, pass);
  const off = keyLeaveCalldata(room);
  return {
    service,
    room,
    pass,
    to: wicket,
    calldata,
    prompt: agentPrompt("key", wicket, calldata),
    off: { calldata: off, prompt: agentPrompt("key-off", wicket, off) },
  };
}

const ZERO = /^0x0{40}$/i;

export async function keyStatus(key: string): Promise<KeyStatus | null> {
  const p = parseKey(key);
  if (!p) return null;
  const { chain } = listsEnv();
  const st = await chain.status(keyRoom(p.service), keyPass(p.key));
  const state = keyState(st);
  if (ZERO.test(st.holder)) return { service: p.service, state };
  const handle = await chain.handleOf(st.holder).catch(() => "");
  return { service: p.service, state, holder: st.holder, ...(handle ? { handle } : {}) };
}

export const noStore = { "cache-control": "no-store" } as const;

export function keyFail(status: number, error: string, code: string, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error, code, ...extra }, { status, headers: noStore });
}

/** Client IP for the in-memory pacing (best effort; Vercel sets x-forwarded-for). */
export const ipOf = (req: Request): string => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";

// ---- the demo API's extra reads -------------------------------------------------------------------

const EXTRA_ABI = parseAbi(["function seen(address) view returns (bool)", "function roomsOf(address) view returns (uint256)"]);
let extra: ReturnType<typeof createPublicClient> | null = null;

/** Has this wallet ever taken a Wicket seat, and how many rooms does it sit in now. */
export async function wicketOf(who: `0x${string}`): Promise<{ seen: boolean; rooms: number }> {
  const { wicket } = listsEnv();
  if (!extra) {
    const rpcs = (process.env.BSC_RPC ? process.env.BSC_RPC.split(",") : ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org"]).map((s) => s.trim()).filter(Boolean);
    extra = createPublicClient({ chain: bsc, transport: fallback(rpcs.map((u) => http(u, { timeout: 8_000, retryCount: 1 }))) });
  }
  const [seen, rooms] = await Promise.all([
    extra.readContract({ address: wicket, abi: EXTRA_ABI, functionName: "seen", args: [who] }),
    extra.readContract({ address: wicket, abi: EXTRA_ABI, functionName: "roomsOf", args: [who] }),
  ]);
  return { seen, rooms: Number(rooms) };
}

/** Sliding-window quota per human (per server instance, best effort). Returns calls left, or -1. */
export function spend(book: Map<string, number[]>, human: string, limit: number, windowMs: number, now = Date.now()): number {
  const k = human.toLowerCase();
  const recent = (book.get(k) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    book.set(k, recent);
    return -1;
  }
  recent.push(now);
  if (book.size > 10_000) book.clear();
  book.set(k, recent);
  return limit - recent.length;
}
