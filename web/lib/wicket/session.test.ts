import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { SIGN_IN_DOMAIN, SIGN_IN_TYPES, finishSignIn, makeChallenge, makeSession, readSession, signInMessage, signatureCandidates } from "./session.ts";

const SECRET = "test-secret";

async function signed(now = 1_800_000_000) {
  const acct = privateKeyToAccount(generatePrivateKey());
  const { token, typedData } = makeChallenge(SECRET, acct.address, "ada.ai", now);
  const sig = await acct.signTypedData({ domain: SIGN_IN_DOMAIN, types: SIGN_IN_TYPES, primaryType: "SignIn", message: typedData.message });
  return { acct, token, sig, typedData };
}

test("sign in: the holder's agent signature starts a session", async () => {
  const { acct, token, sig, typedData } = await signed();
  assert.equal(typedData.message.wallet, acct.address);
  assert.match(typedData.message.statement, /not a transaction/);
  const r = await finishSignIn(SECRET, token, sig, 1_800_000_060);
  assert.deepEqual(r, { ok: true, wallet: acct.address, agentId: "ada.ai" });
  const cookie = `x=1; wicket_session=${encodeURIComponent(makeSession(SECRET, acct.address, 1_800_000_060))}`;
  assert.equal(readSession(SECRET, cookie, 1_800_000_100), acct.address.toLowerCase());
  assert.equal(readSession("other-secret", cookie, 1_800_000_100), null);
  assert.equal(readSession(SECRET, cookie, 1_800_000_060 + 31 * 86400), null);
});

test("sign in: agents' split signatures (r||s with a separate recovery) are accepted", async () => {
  const { acct, token, sig } = await signed();
  const rs = sig.slice(2, 130);
  const r = await finishSignIn(SECRET, token, rs, 1_800_000_010);
  assert.equal(r.ok && r.wallet, acct.address);
  const v01 = `${rs}${parseInt(sig.slice(130), 16) === 27 ? "00" : "01"}`;
  const r2 = await finishSignIn(SECRET, token, v01, 1_800_000_010);
  assert.equal(r2.ok, true);
  assert.equal(signatureCandidates("nope").length, 0);
});

test("sign in: someone else's signature, a forged or expired challenge all fail", async () => {
  const a = await signed();
  const b = await signed();
  const wrong = await finishSignIn(SECRET, a.token, b.sig, 1_800_000_010);
  assert.equal(wrong.ok, false);
  const forged = await finishSignIn("other-secret", a.token, a.sig, 1_800_000_010);
  assert.equal(forged.ok, false);
  const late = await finishSignIn(SECRET, a.token, a.sig, 1_800_000_000 + 16 * 60);
  assert.equal(late.ok, false);
  const tampered = a.token.replace(/^[^.]+/, Buffer.from(JSON.stringify({ w: b.acct.address, a: "ada.ai", n: "x", t: 1_800_000_000 })).toString("base64url"));
  assert.equal((await finishSignIn(SECRET, tampered, b.sig, 1_800_000_010)).ok, false);
  // the message is fixed text plus the holder's own name, wallet, nonce and time
  assert.deepEqual(Object.keys(signInMessage({ wallet: a.acct.address, agentId: "ada.ai", nonce: "n", issuedAt: 1 })), ["statement", "agentId", "wallet", "nonce", "issuedAt"]);
});
