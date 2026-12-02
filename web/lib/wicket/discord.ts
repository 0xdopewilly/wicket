import { createPublicKey, verify, type KeyObject } from "node:crypto";

// Discord plumbing: request signatures (Ed25519) and a small REST client.

const SPKI_ED25519 = Buffer.from("302a300506032b6570032100", "hex");
const keys = new Map<string, KeyObject>();

/** Discord signs every interaction with the app's Ed25519 key over timestamp + raw body. */
export function verifyDiscordRequest(
  publicKeyHex: string,
  signatureHex: string | null,
  timestamp: string | null,
  body: string,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!signatureHex || !timestamp || !/^[0-9a-f]{128}$/i.test(signatureHex) || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(nowSec - Number(timestamp)) > 300) return false; // stale or replayed
  let key = keys.get(publicKeyHex);
  if (!key) {
    key = createPublicKey({ key: Buffer.concat([SPKI_ED25519, Buffer.from(publicKeyHex, "hex")]), format: "der", type: "spki" });
    keys.set(publicKeyHex, key);
  }
  try {
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signatureHex, "hex"));
  } catch {
    return false;
  }
}

export class DiscordError extends Error {
  status: number;
  code: number | undefined;
  constructor(route: string, status: number, code: number | undefined, message: string) {
    super(`${route}: ${status} ${code ?? ""} ${message}`);
    this.status = status;
    this.code = code;
  }
}

export type Rest = <T = unknown>(method: string, path: string, body?: unknown, reason?: string) => Promise<T>;

const API = "https://discord.com/api/v10";

/** Bot-authenticated REST. Waits out rate limits (up to three times) instead of failing. */
export function makeRest(botToken: string): Rest {
  return async function rest<T>(method: string, path: string, body?: unknown, reason?: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const headers: Record<string, string> = {
        authorization: `Bot ${botToken}`,
        "user-agent": "DiscordBot (https://getwicket.vercel.app, 2)",
      };
      if (body !== undefined) headers["content-type"] = "application/json";
      if (reason) headers["x-audit-log-reason"] = encodeURIComponent(reason);
      const res = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      if (res.status === 429 && attempt < 3) {
        const j = (await res.json().catch(() => ({}))) as { retry_after?: number };
        await new Promise((r) => setTimeout(r, Math.min(10, j.retry_after ?? 1) * 1000 + 50));
        continue;
      }
      if (res.status === 204) return undefined as T;
      const j = (await res.json().catch(() => ({}))) as T & { code?: number; message?: string };
      if (!res.ok) throw new DiscordError(`${method} ${path.split("?")[0]}`, res.status, j.code, j.message ?? "error");
      return j;
    }
  };
}

/** Edit the deferred reply to an interaction (no bot token needed; the interaction token authorises it). */
export async function editOriginal(appId: string, token: string, payload: unknown): Promise<void> {
  const res = await fetch(`${API}/webhooks/${appId}/${token}/messages/@original`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new DiscordError("PATCH @original", res.status, undefined, await res.text().catch(() => ""));
}
