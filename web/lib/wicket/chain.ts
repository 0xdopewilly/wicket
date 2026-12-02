import { createPublicClient, fallback, http, type Hex } from "viem";
import { bsc } from "viem/chains";
import { WICKET_ABI } from "./abi.ts";

export type Seat = { holder: `0x${string}`; valid: boolean };
/** `used && !valid`: the account was verified once and has since lost its seat. */
export type SeatStatus = Seat & { used: boolean };

export interface Chain {
  check(room: Hex, pass: Hex): Promise<Seat>;
  status(room: Hex, pass: Hex): Promise<SeatStatus>;
  checkMany(room: Hex, passes: Hex[]): Promise<boolean[]>;
  seats(room: Hex): Promise<bigint>;
  stats(): Promise<{ humans: bigint; totalSeats: bigint }>;
}

const ZERO = "0x0000000000000000000000000000000000000000";
/** Passes per checkMany call; each pass costs up to three registry reads inside one eth_call. */
export const CHECK_BATCH = 150;

export function makeChain(wicket: `0x${string}`, rpcs: string[]): Chain {
  const client = createPublicClient({
    chain: bsc,
    transport: fallback(rpcs.map((u) => http(u, { timeout: 8_000, retryCount: 1 }))),
  });
  return {
    async check(room, pass) {
      const [holder, valid] = await client.readContract({
        address: wicket,
        abi: WICKET_ABI,
        functionName: "check",
        args: [room, pass],
      });
      return { holder, valid: valid && holder !== ZERO };
    },
    async status(room, pass) {
      const [holder, valid, used] = await client.readContract({
        address: wicket,
        abi: WICKET_ABI,
        functionName: "status",
        args: [room, pass],
      });
      return { holder, valid: valid && holder !== ZERO, used };
    },
    async checkMany(room, passes) {
      const out: boolean[] = [];
      for (let i = 0; i < passes.length; i += CHECK_BATCH) {
        const part = await client.readContract({
          address: wicket,
          abi: WICKET_ABI,
          functionName: "checkMany",
          args: [room, passes.slice(i, i + CHECK_BATCH)],
        });
        out.push(...part);
      }
      return out;
    },
    async seats(room) {
      return client.readContract({ address: wicket, abi: WICKET_ABI, functionName: "seats", args: [room] });
    },
    async stats() {
      const [humans, totalSeats] = await Promise.all([
        client.readContract({ address: wicket, abi: WICKET_ABI, functionName: "humans" }),
        client.readContract({ address: wicket, abi: WICKET_ABI, functionName: "totalSeats" }),
      ]);
      return { humans, totalSeats };
    },
  };
}
