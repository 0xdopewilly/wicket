import { BaseError, ContractFunctionRevertedError, createPublicClient, fallback, http, type Hex } from "viem";
import { bsc } from "viem/chains";
import { AGENT_ID_REGISTRY, REGISTRY_ABI, WICKET_ABI } from "./abi.ts";
import { sameRoom, scanFloor, type History } from "./history.ts";
import { scanBack } from "./logs.ts";

export type Seat = { holder: `0x${string}`; valid: boolean };
/** `used && !valid`: the account was verified once and has since lost its seat. */
export type SeatStatus = Seat & { used: boolean };

export type EnterError = "NoAgentID" | "AlreadySeated" | "PassTaken" | "EmptyTag" | "other";
/** What `enter(room, pass)` would do if `from` sent it now. `arg` is the error's argument (a pass or a holder). */
export type Simulation = { ok: true; gas: bigint } | { ok: false; error: EnterError; arg?: string };

export interface Chain {
  check(room: Hex, pass: Hex): Promise<Seat>;
  status(room: Hex, pass: Hex): Promise<SeatStatus>;
  checkMany(room: Hex, passes: Hex[]): Promise<boolean[]>;
  seats(room: Hex): Promise<bigint>;
  stats(): Promise<{ humans: bigint; totalSeats: bigint }>;
  /** Agent ID name of a wallet, without the ".ai" suffix; "" when it has none. */
  handleOf(who: `0x${string}`): Promise<string>;
  /** Wallet behind an Agent ID name; the zero address when nobody holds it. */
  ownerOfHandle(name: string): Promise<`0x${string}`>;
  isAgent(who: `0x${string}`): Promise<boolean>;
  isMember(room: Hex, who: `0x${string}`): Promise<boolean>;
  balance(who: `0x${string}`): Promise<bigint>;
  gasPrice(): Promise<bigint>;
  head(): Promise<number>;
  simulateEnter(from: `0x${string}`, room: Hex, pass: Hex): Promise<Simulation>;
  /** The transaction that seated `holder` on `pass` in `room` (latest first), or null. Best effort. */
  findEntered(room: Hex, holder: `0x${string}`, pass: Hex): Promise<{ tx: Hex; block: number } | null>;
}

const ZERO = "0x0000000000000000000000000000000000000000";
/** Passes per checkMany call; each pass costs up to three registry reads inside one eth_call. */
export const CHECK_BATCH = 150;
/** Wicket v2 deployment block on BNB Chain. */
export const DEPLOY_BLOCK = 137021171;
const ENTERED = WICKET_ABI.find((x) => x.type === "event" && x.name === "Entered")!;

export type ChainOptions = { registry?: `0x${string}`; deployBlock?: number; history?: () => Promise<History> };

export function makeChain(wicket: `0x${string}`, rpcs: string[], opts: ChainOptions = {}): Chain {
  const client = createPublicClient({
    chain: bsc,
    transport: fallback(rpcs.map((u) => http(u, { timeout: 8_000, retryCount: 1 }))),
  });
  // Log scans get their own client: some public BSC endpoints hang on wide eth_getLogs ranges,
  // so they go to the first RPC only, with a short timeout, and give up quietly.
  const logs = createPublicClient({ chain: bsc, transport: http(rpcs[0], { timeout: 8_000, retryCount: 1 }) });
  const registry = opts.registry ?? AGENT_ID_REGISTRY;
  const deployBlock = BigInt(opts.deployBlock ?? DEPLOY_BLOCK);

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
    async handleOf(who) {
      try {
        return await client.readContract({ address: registry, abi: REGISTRY_ABI, functionName: "handleOf", args: [who] });
      } catch (e) {
        if (isRevert(e)) return ""; // the registry reverts for wallets without an Agent ID
        throw e;
      }
    },
    async ownerOfHandle(name) {
      try {
        return await client.readContract({ address: registry, abi: REGISTRY_ABI, functionName: "ownerOfHandle", args: [name] });
      } catch (e) {
        if (isRevert(e)) return ZERO;
        throw e;
      }
    },
    async isAgent(who) {
      return client.readContract({ address: wicket, abi: WICKET_ABI, functionName: "isAgent", args: [who] });
    },
    async isMember(room, who) {
      return client.readContract({ address: wicket, abi: WICKET_ABI, functionName: "isMember", args: [room, who] });
    },
    async balance(who) {
      return client.getBalance({ address: who });
    },
    async gasPrice() {
      return client.getGasPrice();
    },
    async head() {
      return Number(await client.getBlockNumber());
    },
    async simulateEnter(from, room, pass) {
      try {
        await client.simulateContract({ address: wicket, abi: WICKET_ABI, functionName: "enter", args: [room, pass], account: from });
      } catch (e) {
        return decodeEnterError(e);
      }
      try {
        const gas = await client.estimateContractGas({ address: wicket, abi: WICKET_ABI, functionName: "enter", args: [room, pass], account: from });
        return { ok: true, gas };
      } catch (e) {
        return decodeEnterError(e);
      }
    },
    async findEntered(room, holder, pass) {
      try {
        const mine = (l: { args: { pass?: Hex } }) => l.args.pass?.toLowerCase() === pass.toLowerCase();
        const h = opts.history ? await opts.history() : null;
        const old = h?.events
          .filter((e) => e.name === "Entered" && sameRoom(e.room, room) && sameRoom(e.holder, holder) && sameRoom(e.pass, pass))
          .sort((a, b) => b.block - a.block)[0];
        const head = await logs.getBlockNumber();
        const floor = h ? BigInt(scanFloor(Number(deployBlock), Number(head), h)) : deployBlock;
        // A member checking their seat was almost always seated minutes ago: newest windows first.
        const found = await scanBack(
          (fromBlock, toBlock) => logs.getLogs({ address: wicket, event: ENTERED, args: { room, holder }, fromBlock, toBlock }),
          head,
          floor,
          (all) => all.some(mine),
        );
        const hit = found.filter(mine).sort((a, b) => Number((b.blockNumber ?? 0n) - (a.blockNumber ?? 0n)))[0];
        if (hit?.transactionHash && hit.blockNumber !== null) return { tx: hit.transactionHash, block: Number(hit.blockNumber) };
        return old ? { tx: old.tx, block: old.block } : null;
      } catch {
        return null;
      }
    },
  };
}

function isRevert(e: unknown): boolean {
  return e instanceof BaseError && e.walk((x) => x instanceof ContractFunctionRevertedError) !== null;
}

/** Turn a failed enter() simulation into one of the contract's custom errors. */
export function decodeEnterError(e: unknown): Simulation {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError) {
      const name = r.data?.errorName;
      const arg = r.data?.args?.[0];
      if (name === "NoAgentID" || name === "AlreadySeated" || name === "PassTaken" || name === "EmptyTag") {
        return { ok: false, error: name, arg: typeof arg === "string" ? arg : undefined };
      }
    }
  }
  return { ok: false, error: "other", arg: e instanceof Error ? (e as BaseError).shortMessage ?? e.message : String(e) };
}
