import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeFunctionData, keccak256, toBytes } from "viem";
import { WICKET_ABI } from "./abi.ts";
import type { Chain } from "./chain.ts";
import { chainExtras } from "./fake-chain.ts";
import { spend } from "./keys-env.ts";
import {
  cleanService,
  DEMO_SERVICE,
  isService,
  keyEnterCalldata,
  keyFromHeader,
  keyLeaveCalldata,
  keyPass,
  keyRoom,
  keyState,
  maskKey,
  newKey,
  parseKey,
  VERIFY_SNIPPET,
} from "./keys.ts";
import { listRoom } from "./lists.ts";
import { preflightCore } from "./seat.ts";
import { agentPrompt, roomTag } from "./tags.ts";

const A = "0x00000000000000000000000000000000000000a1" as const;
const ZERO = "0x0000000000000000000000000000000000000000" as const;
const WICKET = "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10" as const;
const bytes = (n: number) => new Uint8Array(16).fill(n);

test("service names: lowercase domain-like names only", () => {
  for (const ok of ["human-check", "api.example.com", "a", "x1", "my-api.v2"]) assert.ok(isService(ok), ok);
  for (const bad of ["", "-api", "api-", ".api", "API", "a_b", "a b", "a/b", "x".repeat(49), "ünï"]) assert.ok(!isService(bad), bad);
  assert.equal(cleanService("  https://API.Example.com/ "), "api.example.com");
  assert.equal(cleanService("api_example"), null);
  assert.equal(cleanService(7), null);
});

test("a key names its service, and only 16 random bytes make it", () => {
  const k = newKey("api.example.com", bytes(0xab));
  assert.equal(k, `wk_api.example.com_${"ab".repeat(16)}`);
  assert.deepEqual(parseKey(k), { service: "api.example.com", key: k });
  assert.equal(parseKey(`  ${k}\n`)?.key, k);
  assert.throws(() => newKey("Bad Service"));
  assert.throws(() => newKey("api", new Uint8Array(15)));
  // Real keys are random: two in a row never match.
  assert.notEqual(newKey(DEMO_SERVICE), newKey(DEMO_SERVICE));
  assert.match(newKey(DEMO_SERVICE), /^wk_human-check_[0-9a-f]{32}$/);
});

test("parseKey rejects anything that isn't exactly a key", () => {
  const good = newKey("api", bytes(1));
  for (const bad of [good.toUpperCase(), good.slice(0, -1), good + "0", "wk__" + "0".repeat(32), "wk_api_" + "g".repeat(32), "sk_api_" + "0".repeat(32), null, 5]) {
    assert.equal(parseKey(bad), null, String(bad));
  }
});

test("room and pass are public hashes the developer snippet can rebuild", () => {
  const k = newKey("api.example.com", bytes(7));
  assert.equal(keyRoom("api.example.com"), keccak256(toBytes("wicket:keys:v1:api.example.com")));
  assert.equal(keyPass(k), keccak256(toBytes(`wicket:key:v1:${k}`)));
  // The snippet on /keys and in the docs derives the same two values.
  assert.ok(VERIFY_SNIPPET.includes("keccak256(toBytes(`wicket:keys:v1:${SERVICE}`))"));
  assert.ok(VERIFY_SNIPPET.includes("keccak256(toBytes(`wicket:key:v1:${key}`))"));
  assert.ok(VERIFY_SNIPPET.includes(WICKET));
});

test("key rooms can't collide with list rooms or bot rooms", () => {
  const room = keyRoom("abc");
  assert.notEqual(room, listRoom("abc"));
  assert.notEqual(room, roomTag("secret", 123));
  // Different services, different rooms; different keys, different passes.
  assert.notEqual(keyRoom("a"), keyRoom("b"));
  assert.notEqual(keyPass(newKey("a", bytes(1))), keyPass(newKey("a", bytes(2))));
  // Same secret under two services gives two different passes.
  assert.notEqual(keyPass(newKey("a", bytes(1))), keyPass(newKey("b", bytes(1))));
});

test("the calls: enter(room, pass) turns a key on, leave(room) turns it off", () => {
  const k = newKey("api", bytes(3));
  const on = decodeFunctionData({ abi: WICKET_ABI, data: keyEnterCalldata(keyRoom("api"), keyPass(k)) });
  assert.equal(on.functionName, "enter");
  assert.deepEqual(on.args, [keyRoom("api"), keyPass(k)]);
  const off = decodeFunctionData({ abi: WICKET_ABI, data: keyLeaveCalldata(keyRoom("api")) });
  assert.equal(off.functionName, "leave");
  assert.deepEqual(off.args, [keyRoom("api")]);
  // Fixed wording: the service name never goes into the prompt.
  const p = agentPrompt("key", WICKET, keyEnterCalldata(keyRoom("api"), keyPass(k)));
  assert.ok(p.includes("one key per human"));
  assert.ok(!p.includes("wk_"));
});

test("key state comes straight from status(room, pass)", () => {
  assert.equal(keyState({ holder: A, valid: true, used: true }), "live");
  assert.equal(keyState({ holder: A, valid: false, used: true }), "lost");
  assert.equal(keyState({ holder: ZERO, valid: false, used: true }), "revoked");
  assert.equal(keyState({ holder: ZERO, valid: false, used: false }), "pending");
});

test("keys come from a Bearer header or bare, and never print whole", () => {
  const k = newKey(DEMO_SERVICE, bytes(0x5c));
  assert.equal(keyFromHeader(`Bearer ${k}`), k);
  assert.equal(keyFromHeader(`bearer   ${k}`), k);
  assert.equal(keyFromHeader(k), k);
  assert.equal(keyFromHeader("Bearer nope"), null);
  assert.equal(keyFromHeader(null), null);
  assert.equal(maskKey(k), "wk_human-check_5c5c…5c5c");
  assert.equal(maskKey("nope"), "");
});

test("the quota follows the human, not the key", () => {
  const book = new Map<string, number[]>();
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(spend(book, A, 3, 60_000, t0 + i), 2 - i);
  assert.equal(spend(book, A.toUpperCase().replace("0X", "0x"), 3, 60_000, t0 + 10), -1, "same human in another case is still the same human");
  assert.equal(spend(book, A, 3, 60_000, t0 + 60_003), 2, "the window slides");
});

test("key preflight speaks about keys", async () => {
  const k = newKey("api", bytes(9));
  const chain: Chain = {
    ...chainExtras(),
    check: async () => ({ holder: ZERO, valid: false }),
    status: async () => ({ holder: ZERO, valid: false, used: false }),
    checkMany: async () => [],
    seats: async () => 0n,
    stats: async () => ({ humans: 0n, totalSeats: 0n }),
    ownerOfHandle: async () => A,
    isAgent: async () => true,
    isMember: async () => true,
    balance: async () => 10n ** 15n,
  };
  const taken = await preflightCore(keyRoom("api"), keyPass(k), "ada.ai", chain, "key");
  assert.equal(taken.ready, false);
  assert.equal(taken.checks.at(-1)?.label, "This Agent ID already has a live key for this API");

  const free = await preflightCore(keyRoom("api"), keyPass(k), "ada.ai", { ...chain, isMember: async () => false, simulateEnter: async () => ({ ok: true, gas: 120_000n }) }, "key", "zh");
  assert.equal(free.ready, true);
  assert.equal(free.checks.find((c) => c.key === "seat")?.label, "还没有这个 API 的密钥");
});

// ---- live badges ------------------------------------------------------------------------------------

import { badgeSvg, badgeToken, badgeUrl, readBadgeToken } from "./badge.ts";

test("badge tokens are signed: only the bot can hand out a group's badge", () => {
  const t = badgeToken("s3cret", "t", -1001234567890);
  assert.match(t, /^tm1001234567890\.[A-Za-z0-9_-]{12}$/);
  assert.deepEqual(readBadgeToken("s3cret", t), { p: "t", id: "-1001234567890" });
  assert.equal(readBadgeToken("other", t), null, "another secret can't read it");
  assert.equal(readBadgeToken("s3cret", t.replace("tm100", "tm200")), null, "a changed id breaks the signature");
  const d = badgeToken("s3cret", "d", "1577701457312878722");
  assert.deepEqual(readBadgeToken("s3cret", d), { p: "d", id: "1577701457312878722" });
  assert.equal(readBadgeToken("s3cret", d.replace(/^d/, "t")), null, "a Discord token can't pass as Telegram");
  assert.equal(badgeUrl("https://x.dev/", "tg", t), `https://x.dev/badge/tg/${t}.svg`);
});

test("badge svg shows the live count and escapes everything", () => {
  const s = badgeSvg(1234, "verified humans");
  assert.ok(s.startsWith("<svg"));
  assert.ok(s.includes(">1,234 verified humans<"));
  assert.ok(badgeSvg(null, "x").includes(">offline<"));
  assert.ok(!badgeSvg(1, "<script>").includes("<script>"));
});
