import { createPublicClient, fallback, http, parseAbi, type Hex } from "viem";
import { bsc } from "viem/chains";
import { SITE } from "../site.ts";
import { WICKET_ABI } from "./abi.ts";
import { FOUNDING_HUMANS, FOUNDING_ROOM } from "./humans.ts";
import { loadHistory, scanFloor, type HistoryEvent } from "./history.ts";
import { DEMO_SERVICE, isService, keyLeaveCalldata, keyRoom } from "./keys.ts";
import { agentPrompt } from "./tags.ts";
import { rangeSafe, scanBack } from "./logs.ts";

// "My Wicket": everything one Agent ID holder has on Wicket, read from BNB Chain. All of it is
// public on chain already, so there is nothing to sign in to; the page only remembers which name
// you typed. Rooms are hashes, so a seat is named only when the room is one we can recognise
// (the founding list, an API key room); Telegram and Discord rooms stay anonymous on purpose.

const WICKET = (process.env.WICKET_ADDRESS ?? SITE.contract) as `0x${string}`;
const REGISTRY = (process.env.AGENT_ID_REGISTRY || "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F") as `0x${string}`;
const DEPLOY = Number(process.env.WICKET_DEPLOY_BLOCK ?? 137021171);
const LOG_RPC = process.env.BSC_LOG_RPC ?? "https://bsc-rpc.publicnode.com";

const REG_ABI = parseAbi(["function handleOf(address) view returns (string)", "function ownerOfHandle(string) view returns (address)"]);
const HUMANS_ABI = parseAbi(["function tokenOf(address) view returns (uint256)", "function tokenJSON(uint256) view returns (string)"]);
const EXTRA_ABI = parseAbi([
  "function seen(address) view returns (bool)",
  "function roomsOf(address) view returns (uint256)",
  "function passOf(bytes32 room, address holder) view returns (bytes32)",
]);

export type MeSeat = {
  room: Hex;
  pass: Hex;
  kind: "founding" | "key" | "room";
  /** For key rooms: the API's service name. */
  service?: string;
  block: number;
  time: number;
  tx: Hex;
};

/** A key room for one API. `pass` is the fingerprint of the live key, or null when none is on. */
export type MeKey = { service: string; room: Hex; pass: Hex | null; off: { calldata: Hex; prompt: string } };

export type Me = {
  wallet: `0x${string}`;
  name: string | null;
  agentId: boolean;
  everSeated: boolean;
  seatsNow: number;
  founding: { onList: boolean; id: number; image: string | null; live: boolean };
  keys: MeKey[];
  seats: MeSeat[];
  /** True when the seat list may be missing rows (log endpoints refused); the counters are still exact. */
  partial: boolean;
};

let client: ReturnType<typeof createPublicClient> | null = null;
function bnb() {
  if (!client) {
    const rpcs = (process.env.BSC_RPC ? process.env.BSC_RPC.split(",") : ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org"])
      .map((s) => s.trim())
      .filter(Boolean);
    client = createPublicClient({ chain: bsc, transport: fallback(rpcs.map((u) => http(u, { timeout: 10_000, retryCount: 1 }))) });
  }
  return client;
}

const ZERO_ADDR = /^0x0{40}$/i;
const ZERO_HASH = /^0x0{64}$/i;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** A name.ai or a wallet, to the wallet. Returns an error message for anything else. */
export async function resolveWho(input: string): Promise<{ wallet: `0x${string}` } | { error: string }> {
  const v = input.trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(v)) return { wallet: v as `0x${string}` };
  const name = v.toLowerCase().replace(/^@/, "").replace(/\.ai$/, "");
  if (!/^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u.test(name)) return { error: "Type your Agent ID name (like ada.ai) or a wallet address." };
  const wallet = await bnb().readContract({ address: REGISTRY, abi: REG_ABI, functionName: "ownerOfHandle", args: [name] });
  if (ZERO_ADDR.test(wallet)) return { error: `No Agent ID is called ${name}.ai.` };
  return { wallet };
}

type Ev = Pick<HistoryEvent, "name" | "room" | "pass" | "block" | "logIndex" | "tx" | "time">;

/** Every Entered/Left of one holder: the history file plus a live scan of the newest blocks. */
async function eventsOf(wallet: `0x${string}`): Promise<{ events: Ev[]; partial: boolean }> {
  const hist = await loadHistory();
  const past: Ev[] = hist.events.filter((e) => same(e.holder, wallet));
  const logs = createPublicClient({ chain: bsc, transport: http(LOG_RPC, { timeout: 10_000, retryCount: 1 }) });
  try {
    const head = await logs.getBlockNumber();
    const floor = BigInt(scanFloor(DEPLOY, Number(head), hist));
    const read = async (fromBlock: bigint, toBlock: bigint) => {
      const [entered, left] = await Promise.all([
        logs.getContractEvents({ address: WICKET, abi: WICKET_ABI, eventName: "Entered", args: { holder: wallet }, fromBlock, toBlock }),
        logs.getContractEvents({ address: WICKET, abi: WICKET_ABI, eventName: "Left", args: { holder: wallet }, fromBlock, toBlock }),
      ]);
      return [...entered, ...left].map((l) => {
        const a = l.args as { room?: Hex; pass?: Hex };
        return {
          name: l.eventName as "Entered" | "Left",
          room: a.room!,
          pass: a.pass!,
          block: Number(l.blockNumber),
          logIndex: l.logIndex ?? 0,
          tx: l.transactionHash!,
          time: 0,
        } satisfies Ev;
      });
    };
    const fresh = floor <= head ? await scanBack((f, t) => rangeSafe(read, f, t), head, floor) : [];
    // times for fresh rows (few, so one block read each)
    const blocks = [...new Set(fresh.map((e) => e.block))];
    const times = new Map(
      await Promise.all(blocks.map(async (n) => [n, Number((await logs.getBlock({ blockNumber: BigInt(n) })).timestamp)] as const)),
    );
    for (const e of fresh) e.time = times.get(e.block) ?? 0;
    const seen = new Set(past.map((e) => `${e.tx.toLowerCase()}:${e.logIndex}`));
    return { events: [...past, ...fresh.filter((e) => !seen.has(`${e.tx.toLowerCase()}:${e.logIndex}`))], partial: false };
  } catch {
    return { events: past, partial: true };
  }
}

/** The holder's current seats, newest first, checked against passOf on the contract right now. */
async function seatsOf(wallet: `0x${string}`, services: string[]): Promise<{ seats: MeSeat[]; partial: boolean }> {
  const { events, partial } = await eventsOf(wallet);
  events.sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
  const open = new Map<string, Ev>();
  for (const e of events) {
    const k = e.room.toLowerCase();
    if (e.name === "Entered") open.set(k, e);
    else open.delete(k);
  }
  const rooms = [...open.values()];
  const now = rooms.length
    ? await bnb().multicall({
        allowFailure: true,
        contracts: rooms.map((e) => ({ address: WICKET, abi: EXTRA_ABI, functionName: "passOf", args: [e.room, wallet] }) as const),
      })
    : [];
  const keyRooms = new Map(services.map((s) => [keyRoom(s).toLowerCase(), s]));
  const seats: MeSeat[] = [];
  rooms.forEach((e, i) => {
    const r = now[i];
    // a seat taken over by a newer wallet of the same human, or given up in a way the scan missed
    if (r && r.status === "success" && (ZERO_HASH.test(r.result as string) || !same(r.result as string, e.pass))) return;
    const room = e.room.toLowerCase();
    const service = keyRooms.get(room);
    seats.push({
      room: e.room,
      pass: e.pass,
      kind: same(room, FOUNDING_ROOM) ? "founding" : service ? "key" : "room",
      ...(service ? { service } : {}),
      block: e.block,
      time: e.time,
      tx: e.tx,
    });
  });
  seats.sort((a, b) => b.block - a.block);
  return { seats, partial };
}

export async function readMe(wallet: `0x${string}`, extraServices: string[] = []): Promise<Me> {
  const c = bnb();
  const services = [...new Set([DEMO_SERVICE, ...extraServices.filter(isService)])].slice(0, 12);
  const [handle, agentId, everSeated, rooms, onList, tokenId, passes, seatList] = await Promise.all([
    c.readContract({ address: REGISTRY, abi: REG_ABI, functionName: "handleOf", args: [wallet] }).catch(() => ""),
    c.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "isAgent", args: [wallet] }),
    c.readContract({ address: WICKET, abi: EXTRA_ABI, functionName: "seen", args: [wallet] }),
    c.readContract({ address: WICKET, abi: EXTRA_ABI, functionName: "roomsOf", args: [wallet] }),
    c.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "isMember", args: [FOUNDING_ROOM, wallet] }),
    c.readContract({ address: FOUNDING_HUMANS, abi: HUMANS_ABI, functionName: "tokenOf", args: [wallet] }),
    c.multicall({
      allowFailure: true,
      contracts: services.map((s) => ({ address: WICKET, abi: EXTRA_ABI, functionName: "passOf", args: [keyRoom(s), wallet] }) as const),
    }),
    seatsOf(wallet, services),
  ]);

  let image: string | null = null;
  let live = false;
  const id = Number(tokenId);
  if (id > 0) {
    const raw = await c.readContract({ address: FOUNDING_HUMANS, abi: HUMANS_ABI, functionName: "tokenJSON", args: [tokenId] });
    const j = JSON.parse(raw) as { image: string; attributes: { trait_type: string; value: string | number }[] };
    image = j.image;
    live = j.attributes.find((a) => a.trait_type === "Status")?.value === "Human";
  }

  const keys: MeKey[] = services.map((service, i) => {
    const r = passes[i];
    const pass = r && r.status === "success" && !ZERO_HASH.test(r.result as string) ? (r.result as Hex) : null;
    const room = keyRoom(service);
    const calldata = keyLeaveCalldata(room);
    return { service, room, pass, off: { calldata, prompt: agentPrompt("key-off", WICKET, calldata) } };
  });

  return {
    wallet,
    name: handle ? `${handle}.ai` : null,
    agentId,
    everSeated,
    seatsNow: Number(rooms),
    founding: { onList, id, image, live },
    keys,
    seats: seatList.seats,
    partial: seatList.partial,
  };
}

/** Name and Agent ID status for one wallet (for sign-in). */
export async function identity(wallet: `0x${string}`): Promise<{ name: string | null; agentId: boolean }> {
  const c = bnb();
  const [handle, agentId] = await Promise.all([
    c.readContract({ address: REGISTRY, abi: REG_ABI, functionName: "handleOf", args: [wallet] }).catch(() => ""),
    c.readContract({ address: WICKET, abi: WICKET_ABI, functionName: "isAgent", args: [wallet] }),
  ]);
  return { name: handle ? `${handle}.ai` : null, agentId };
}

/** What anyone may see for a holder who isn't signed in as them: the summary, no seat or key detail. */
export function publicView(me: Me): Me {
  return { ...me, keys: me.keys.map((k) => ({ ...k, pass: k.pass ? ("0x" as Hex) : null })), seats: [] };
}
