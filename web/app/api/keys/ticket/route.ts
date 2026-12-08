import { isPass } from "@/lib/wicket/lists.ts";
import { cleanService } from "@/lib/wicket/keys.ts";
import { keyFail, keyTicket, noStore } from "@/lib/wicket/keys-env.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/keys/ticket {service, pass} -> KeyTicket: the one call that turns a key on.
// The browser makes the key and sends only its fingerprint (the pass), so the key itself never
// reaches this server. The prompt is fixed wording; nothing a caller typed goes into it.

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { service?: unknown; pass?: unknown } | null;
  const service = cleanService(body?.service);
  if (!service) return keyFail(400, "A service name is lowercase letters, numbers, dots or hyphens, up to 48 characters.", "bad-input");
  if (!isPass(body?.pass)) return keyFail(400, "That key fingerprint isn't valid.", "bad-input");
  return Response.json(keyTicket(service, body.pass.toLowerCase() as `0x${string}`), { headers: noStore });
}
