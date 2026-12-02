import { createPublicClient, fallback, http, type Hex } from "viem";
import { bsc } from "viem/chains";
import { WICKET_ABI } from "./abi.ts";

export type Seat = { holder: `0x${string}`; valid: boolean };

export interface Chain {
  check(room: Hex, pass: Hex): Promise<Seat>;
  seats(room: Hex): Promise<bigint>;
  stats(): Promise<{ humans: bigint; totalSeats: bigint }>;
}

const ZERO = "0x0000000000000000000000000000000000000000";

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
