import { encodeFunctionData, keccak256, toBytes, type Hex } from "viem";
import { WICKET_ABI } from "./abi.ts";

// Wicket Keys: one API key per human. Free tiers, trials and faucets get farmed by people who make
// endless keys, and an agent can make a thousand a minute. A Wicket key only works while its owner
// holds a seat for it on the Wicket contract, and a seat needs a Binance Agent ID: one per Binance
// user, and one seat per Agent ID per room. So each human gets one live key per API.
//
// There is no database and no secret on our side. Any API checks a key with one free read:
//
//   service  the API's own name, ideally its domain ("api.example.com"). Picked by the API, no sign-up.
//   room   = keccak256("wicket:keys:v1:" + service)    public, like a list's room
//   key    = "wk_" + service + "_" + 32 hex chars       random, known only to its owner
//   pass   = keccak256("wicket:key:v1:" + key)          what goes on chain: a fingerprint, not the key
//   check(room, pass) -> (holder, valid)               valid = seated and still holds the Agent ID
//
// The owner's agent turns a key on with enter(room, pass). Leaking it is fixed with leave(room): the
// key dies, and the owner can turn on a new one. Lose the Agent ID and every key it backs dies too.
// Rate limits should count the holder, not the key: a human who swaps keys is still one human.
//
// This module is isomorphic (viem only), so the browser can make a key without sending it anywhere.

export const SERVICE_MAX = 48;
const SERVICE = /^[a-z0-9](?:[a-z0-9.-]{0,46}[a-z0-9])?$/;
const KEY = /^wk_([a-z0-9](?:[a-z0-9.-]{0,46}[a-z0-9])?)_([0-9a-f]{32})$/;

/** The demo API on this site: "is this wallet a unique human?". */
export const DEMO_SERVICE = "human-check";

export type KeyState =
  /** Seated, and the holder still passes the Agent ID check. The key works. */
  | "live"
  /** Never seated: the owner's agent hasn't sent enter() yet. */
  | "pending"
  /** Was seated, then the holder left the room: the owner turned the key off. */
  | "revoked"
  /** Seated, but the holder no longer passes the Agent ID check. */
  | "lost";

export function isService(s: unknown): s is string {
  return typeof s === "string" && s.length <= SERVICE_MAX && SERVICE.test(s);
}

/** Lowercases and trims what someone typed as a service name; null when it can't be one. */
export function cleanService(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const v = s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return isService(v) ? v : null;
}

export function keyRoom(service: string): Hex {
  if (!isService(service)) throw new Error("bad service");
  return keccak256(toBytes(`wicket:keys:v1:${service}`));
}

/** A fresh key for `service`. `rand` is for tests; normally 16 bytes from the platform's CSPRNG. */
export function newKey(service: string, rand?: Uint8Array): string {
  if (!isService(service)) throw new Error("bad service");
  const b = rand ?? globalThis.crypto.getRandomValues(new Uint8Array(16));
  if (b.length !== 16) throw new Error("need 16 random bytes");
  return `wk_${service}_${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

export function parseKey(key: unknown): { service: string; key: string } | null {
  if (typeof key !== "string") return null;
  const k = key.trim();
  const m = KEY.exec(k);
  return m && m[1].length <= SERVICE_MAX ? { service: m[1], key: k } : null;
}

/** The pass a key sits on. Only this fingerprint ever goes on chain. */
export function keyPass(key: string): Hex {
  if (!parseKey(key)) throw new Error("bad key");
  return keccak256(toBytes(`wicket:key:v1:${key.trim()}`));
}

/** Reads a key out of an Authorization header ("Bearer wk_...") or a bare key. */
export function keyFromHeader(h: string | null): string | null {
  if (!h) return null;
  const v = h.trim().replace(/^Bearer\s+/i, "");
  return parseKey(v)?.key ?? null;
}

export function keyEnterCalldata(room: Hex, pass: Hex): Hex {
  return encodeFunctionData({ abi: WICKET_ABI, functionName: "enter", args: [room, pass] });
}

export function keyLeaveCalldata(room: Hex): Hex {
  return encodeFunctionData({ abi: WICKET_ABI, functionName: "leave", args: [room] });
}

/** What a key is worth, from the contract's status(room, pass). */
export function keyState(s: { holder: string; valid: boolean; used: boolean }): KeyState {
  if (s.valid) return "live";
  if (!/^0x0{40}$/i.test(s.holder)) return "lost";
  return s.used ? "revoked" : "pending";
}

/** Shown on key pages and docs: a whole key is never needed to tell keys apart. */
export function maskKey(key: string): string {
  const p = parseKey(key);
  if (!p) return "";
  const secret = p.key.slice(-32);
  return `wk_${p.service}_${secret.slice(0, 4)}…${secret.slice(-4)}`;
}

/** The whole check, written out for developers (docs and the /keys page show this exact code). */
export const VERIFY_SNIPPET = `import { createPublicClient, http, keccak256, parseAbi, toBytes } from "viem";
import { bsc } from "viem/chains";

const WICKET = "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10";
const SERVICE = "api.example.com"; // your API's name: pick it, no sign-up
const abi = parseAbi(["function check(bytes32 room, bytes32 pass) view returns (address holder, bool valid)"]);
const bnb = createPublicClient({ chain: bsc, transport: http() });

/** The human behind a Wicket key, or null. Rate-limit by this address, not by key. */
export async function wicketHuman(key: string) {
  if (!key.startsWith(\`wk_\${SERVICE}_\`)) return null;
  const room = keccak256(toBytes(\`wicket:keys:v1:\${SERVICE}\`));
  const pass = keccak256(toBytes(\`wicket:key:v1:\${key}\`));
  const [holder, valid] = await bnb.readContract({ address: WICKET, abi, functionName: "check", args: [room, pass] });
  return valid ? holder : null;
}`;
