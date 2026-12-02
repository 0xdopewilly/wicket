import { createPublicClient, decodeEventLog, encodeEventTopics, fallback, http, numberToHex, type Hex } from "viem";
import { bsc } from "viem/chains";
import { AGENT_ID_REGISTRY, REGISTRY_ABI, WICKET_ABI } from "./abi.ts";
import type { SeatLog } from "./lists.ts";

// The chain reads Wicket Lists needs on top of Chain: a room's Entered/Left events, block times and
// hashes (for the draw), and Agent ID names in bulk.

export interface ListChain {
  head(): Promise<number>;
  /** Entered and Left events for one room in [from, to]. One window; callers page with scanBack. */
  logs(room: Hex, from: number, to: number): Promise<SeatLog[]>;
  block(n: number): Promise<{ time: number; hash: Hex }>;
  /** Agent ID names (without ".ai"), "" for wallets without one. Same order as `holders`. */
  names(holders: `0x${string}`[]): Promise<string[]>;
}

const [ENTERED] = encodeEventTopics({ abi: WICKET_ABI, eventName: "Entered" });
const [LEFT] = encodeEventTopics({ abi: WICKET_ABI, eventName: "Left" });

type RpcLog = { blockNumber: Hex; logIndex: Hex; transactionHash: Hex; data: Hex; topics: [Hex, ...Hex[]] };

export function makeListChain(wicket: `0x${string}`, rpcs: string[], registry: `0x${string}` = AGENT_ID_REGISTRY): ListChain {
  const client = createPublicClient({ chain: bsc, transport: fallback(rpcs.map((u) => http(u, { timeout: 8_000, retryCount: 1 }))) });
  // Wide eth_getLogs only on the first endpoint (publicnode); the dataseeds hang on them.
  const logClient = createPublicClient({ chain: bsc, transport: http(rpcs[0], { timeout: 10_000, retryCount: 1 }) });

  return {
    async head() {
      return Number(await client.getBlockNumber());
    },
    async logs(room, from, to) {
      const raw = (await logClient.request({
        method: "eth_getLogs",
        params: [{ address: wicket, fromBlock: numberToHex(from), toBlock: numberToHex(to), topics: [[ENTERED, LEFT], room] }],
      })) as unknown as RpcLog[];
      return raw.map((l) => {
        const ev = decodeEventLog({ abi: WICKET_ABI, data: l.data, topics: l.topics });
        const args = ev.args as { holder: `0x${string}`; pass: Hex };
        return {
          name: ev.eventName as "Entered" | "Left",
          block: Number(l.blockNumber),
          logIndex: Number(l.logIndex),
          tx: l.transactionHash,
          holder: args.holder,
          pass: args.pass,
        };
      });
    },
    async block(n) {
      const b = await client.getBlock({ blockNumber: BigInt(n) });
      return { time: Number(b.timestamp), hash: b.hash };
    },
    async names(holders) {
      if (!holders.length) return [];
      const res = await client.multicall({
        allowFailure: true,
        contracts: holders.map((h) => ({ address: registry, abi: REGISTRY_ABI, functionName: "handleOf", args: [h] }) as const),
      });
      return res.map((r) => (r.status === "success" ? String(r.result) : ""));
    },
  };
}
