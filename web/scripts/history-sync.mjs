// Keeps lib/wicket/history.json: every Entered/Left event the Wicket contract has emitted, with block times.
//
// Why: public BNB Chain endpoints keep event logs for about a day (publicnode answers an empty list for older
// blocks, the rest refuse), so a list or the gate log read only from logs forgets its old seats. Run this
// script at least once a day: it rescans the recent window (about 15 hours) and appends what it finds.
// The site reads the file from GitHub at run time and scans only the blocks after it. Every seat in it is
// still re-checked against the contract's live state before it is shown.
//
//   node scripts/history-sync.mjs                 rescan the recent window and append new events
//   node scripts/history-sync.mjs --seed <tx>...  rebuild events from transactions (sender + enter() input)
//
// No dependencies: plain Node 18+.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "lib", "wicket", "history.json");
const RPC = process.env.BSC_LOG_RPC ?? "https://bsc-rpc.publicnode.com";
const WICKET = (process.env.WICKET_ADDRESS ?? "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10").toLowerCase();
const DEPLOY = Number(process.env.WICKET_DEPLOY_BLOCK ?? 137021171);
const REGISTRY = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
/** Blocks rescanned each run (about 15 hours), cut to what the endpoint still keeps. */
const SPAN = 120_000;
const WINDOW = 5_000;
const CONFIRMATIONS = 5;
const TOPIC = {
  "0xc873776338160ec57fd5200984b5e612b40e731b2f4bddf0522477ef9a184453": "Entered",
  "0xacbdadc71b39d76f5c34853c8fc268ae8855ddf25b9405947462d5ebdca0275e": "Left",
};
const ENTER = "0x88565243"; // enter(bytes32,bytes32)

const hex = (n) => "0x" + n.toString(16);

async function rpc(method, params, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(15_000),
      });
      const j = await r.json();
      if (j.error) throw new Error(`${method}: ${j.error.message}`);
      return j.result;
    } catch (e) {
      if (i + 1 >= tries) throw e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
}

function load() {
  try {
    return JSON.parse(readFileSync(FILE, "utf8"));
  } catch {
    return { contract: WICKET, deployBlock: DEPLOY, upTo: DEPLOY - 1, events: [] };
  }
}

function save(h) {
  h.events.sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
  writeFileSync(FILE, JSON.stringify(h, null, 1) + "\n");
}

const key = (e) => `${e.tx.toLowerCase()}:${e.logIndex}`;
const times = new Map();
async function timeOf(block) {
  if (!times.has(block)) times.set(block, Number((await rpc("eth_getBlockByNumber", [hex(block), false])).timestamp));
  return times.get(block);
}

async function logsIn(from, to) {
  try {
    return await rpc("eth_getLogs", [{ address: WICKET, fromBlock: hex(from), toBlock: hex(to), topics: [Object.keys(TOPIC)] }]);
  } catch (e) {
    if (to - from < 500) throw e;
    const mid = from + Math.floor((to - from) / 2);
    return [...(await logsIn(from, mid)), ...(await logsIn(mid + 1, to))];
  }
}

// publicnode answers [] (not an error) for blocks it no longer keeps, and how far back it keeps depends on the
// backend that takes the call. The Agent ID registry logs every few seconds, so an empty answer for it means
// "not kept": find the oldest kept block and scan from there.
const served = async (b) => (await rpc("eth_getLogs", [{ address: REGISTRY, fromBlock: hex(b), toBlock: hex(b + 1500) }])).length > 0;
async function oldestServed(want, head) {
  if (await served(want)) return want;
  let lo = want, hi = head - 2000;
  if (!(await served(hi))) throw new Error("the endpoint serves no recent logs");
  while (hi - lo > 1500) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (await served(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

async function sync() {
  const h = load();
  const head = Number(await rpc("eth_blockNumber", [])) - CONFIRMATIONS;
  const from = await oldestServed(Math.max(DEPLOY, head - SPAN), head);
  if (h.upTo + 1 < from) console.warn(`note: history ends at ${h.upTo}, this endpoint serves logs from ${from}`);

  const ranges = [];
  for (let a = from; a <= head; a += WINDOW) ranges.push([a, Math.min(a + WINDOW - 1, head)]);
  const raw = [];
  for (let i = 0; i < ranges.length; i += 6) {
    for (const part of await Promise.all(ranges.slice(i, i + 6).map(([a, b]) => logsIn(a, b)))) raw.push(...part);
  }

  const have = new Set(h.events.map(key));
  const fresh = [];
  for (const l of raw) {
    const e = {
      name: TOPIC[l.topics[0]],
      room: l.topics[1],
      holder: "0x" + l.topics[2].slice(26),
      pass: l.data.slice(0, 66),
      block: Number(l.blockNumber),
      logIndex: Number(l.logIndex),
      tx: l.transactionHash,
    };
    if (!e.name || have.has(key(e))) continue;
    e.time = await timeOf(e.block);
    fresh.push(e);
    have.add(key(e));
  }
  if (!fresh.length) {
    // Nothing new, but the scan joined up with the file: record how far it is now known to be complete.
    if (from <= h.upTo + 1 && head > h.upTo) { h.upTo = head; save(h); }
    console.log(`no new events in ${from}..${head} (${h.events.length} on file, up to ${h.upTo})`);
    return;
  }
  h.events.push(...fresh);
  h.upTo = head;
  save(h);
  console.log(`added ${fresh.length} event(s); ${h.events.length} on file, up to ${head}`);
}

/** For blocks whose logs are gone: an enter() transaction still shows who sent it and with which room and pass. */
async function seed(txs) {
  const h = load();
  const have = new Set(h.events.map(key));
  for (const hash of txs) {
    const tx = await rpc("eth_getTransactionByHash", [hash]);
    if (!tx) throw new Error(`${hash}: not found`);
    if (tx.to?.toLowerCase() !== WICKET || !tx.input.startsWith(ENTER) || tx.input.length !== 138) throw new Error(`${hash}: not an enter() call to Wicket`);
    const block = Number(tx.blockNumber);
    // A receipt would give the log index; once it is pruned, the transaction's index keeps the order right.
    const e = {
      name: "Entered",
      room: "0x" + tx.input.slice(10, 74),
      holder: tx.from,
      pass: "0x" + tx.input.slice(74, 138),
      block,
      logIndex: Number(tx.transactionIndex),
      tx: tx.hash,
      time: await timeOf(block),
      from: "tx",
    };
    if (have.has(key(e))) continue;
    h.events.push(e);
    have.add(key(e));
    console.log(`seeded ${hash.slice(0, 10)} block ${block}`);
  }
  save(h);
}

const args = process.argv.slice(2);
if (args[0] === "--seed") await seed(args.slice(1));
else await sync();
