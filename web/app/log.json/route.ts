import { createPublicClient, http, type Hex } from "viem";
import { bsc } from "viem/chains";
import { WICKET_ABI } from "@/lib/wicket/abi.ts";
import { loadHistory, scanFloor } from "@/lib/wicket/history.ts";
import { scanBack } from "@/lib/wicket/logs.ts";

// The gate log on the home page: the latest seats taken and given up on the Wicket contract,
// read from BNB Chain events, each re-checked against the contract right now. Events older than public
// endpoints still serve (about a day) come from the history file (lib/wicket/history.ts).

export const runtime = "nodejs";
export const revalidate = 20;

const WICKET = (process.env.WICKET_ADDRESS ?? "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10") as `0x${string}`;
const DEPLOY = BigInt(process.env.WICKET_DEPLOY_BLOCK ?? 137021171);
// Log queries need an RPC that serves wide block ranges; publicnode does, the dataseeds don't.
const LOG_RPC = process.env.BSC_LOG_RPC ?? "https://bsc-rpc.publicnode.com";
const MAX = 12;
const KEEP = 60;
const ZERO = "0x0000000000000000000000000000000000000000";

export type GateEvent = {
  kind: "enter" | "leave" | "takeover";
  block: number;
  time: number;
  tx: Hex;
  room: Hex;
  holder: `0x${string}`;
  /** Entered rows only: what the contract says about that seat now. */
  now?: "seated" | "moved" | "lost-id";
};

type Log = {
  eventName: "Entered" | "Left";
  blockNumber: bigint;
  logIndex: number;
  transactionHash: Hex;
  args: { room?: Hex; holder?: `0x${string}`; pass?: Hex };
};

// Warm instances remember what they've read and only scan new blocks.
let seen: { upTo: bigint; logs: Log[] } | null = null;

const newestFirst = (a: Log, b: Log) => (a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1);

export async function GET() {
  const client = createPublicClient({ chain: bsc, transport: http(LOG_RPC, { timeout: 10_000, retryCount: 1 }) });
  try {
    const head = await client.getBlockNumber();
    const read = async (fromBlock: bigint, toBlock: bigint) =>
      ((await client.getContractEvents({ address: WICKET, abi: WICKET_ABI, fromBlock, toBlock })) as unknown as Log[]).filter(
        (l) => l.eventName === "Entered" || l.eventName === "Left",
      );
    const hist = await loadHistory();
    const known = new Map(hist.events.map((e) => [BigInt(e.block), e.time]));
    let logs: Log[];
    if (seen && head > seen.upTo) {
      const fresh = await scanBack(read, head, seen.upTo + 1n);
      logs = [...fresh, ...seen.logs];
    } else if (seen) {
      logs = seen.logs;
    } else {
      const past: Log[] = hist.events.map((e) => ({
        eventName: e.name,
        blockNumber: BigInt(e.block),
        logIndex: e.logIndex,
        transactionHash: e.tx,
        args: { room: e.room, holder: e.holder, pass: e.pass },
      }));
      const floor = BigInt(scanFloor(Number(DEPLOY), Number(head), hist));
      const fresh = floor <= head ? await scanBack(read, head, floor, (all) => all.length >= MAX * 2) : [];
      logs = [...fresh, ...past];
    }
    logs.sort(newestFirst);
    logs = logs.filter((l, i) => i === 0 || !(l.transactionHash === logs[i - 1].transactionHash && l.logIndex === logs[i - 1].logIndex)).slice(0, KEEP);
    seen = { upTo: head > (seen?.upTo ?? 0n) ? head : seen!.upTo, logs };

    // A Left and an Entered for the same room in one transaction is a stale-seat takeover.
    const leftIn = new Set(logs.filter((l) => l.eventName === "Left").map((l) => `${l.transactionHash}:${l.args.room}`));
    const enteredIn = new Set(logs.filter((l) => l.eventName === "Entered").map((l) => `${l.transactionHash}:${l.args.room}`));
    const rows = logs
      .filter((l) => !(l.eventName === "Left" && enteredIn.has(`${l.transactionHash}:${l.args.room}`)))
      .slice(0, MAX);

    const entered = rows.filter((l) => l.eventName === "Entered");
    const [statuses, blocks, humans, seats] = await Promise.all([
      entered.length
        ? client.multicall({
            allowFailure: true,
            contracts: entered.map((l) => ({ address: WICKET, abi: WICKET_ABI, functionName: "status", args: [l.args.room!, l.args.pass!] }) as const),
          })
        : Promise.resolve([]),
      Promise.all(
        [...new Set(rows.map((l) => l.blockNumber))]
          .filter((n) => !known.has(n))
          .map((n) => client.getBlock({ blockNumber: n })),
      ),
      client.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "humans" }),
      client.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "totalSeats" }),
    ]);
    const time = new Map<bigint | null, number>([...known, ...blocks.map((b) => [b.number, Number(b.timestamp)] as const)]);

    const events: GateEvent[] = rows.map((l) => {
      const base = {
        block: Number(l.blockNumber),
        time: time.get(l.blockNumber) ?? 0,
        tx: l.transactionHash,
        room: l.args.room!,
        holder: l.args.holder!,
      };
      if (l.eventName === "Left") return { kind: "leave", ...base };
      const st = statuses[entered.indexOf(l)];
      let now: GateEvent["now"];
      if (st && st.status === "success") {
        const [holder, valid] = st.result as readonly [`0x${string}`, boolean, boolean];
        now = holder.toLowerCase() !== l.args.holder!.toLowerCase() || holder === ZERO ? "moved" : valid ? "seated" : "lost-id";
      }
      return { kind: leftIn.has(`${l.transactionHash}:${l.args.room}`) ? "takeover" : "enter", ...base, now };
    });

    return Response.json(
      { head: Number(head), humans: Number(humans), seats: Number(seats), events },
      { headers: { "cache-control": "public, s-maxage=20, stale-while-revalidate=60" } },
    );
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message.slice(0, 160) : "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
