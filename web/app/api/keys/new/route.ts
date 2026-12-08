import { cleanService, DEMO_SERVICE, keyPass, newKey } from "@/lib/wicket/keys.ts";
import { keyFail, keyTicket, noStore } from "@/lib/wicket/keys-env.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/keys/new[?service=api.example.com] -> a fresh key plus the call that turns it on.
// For agents that can't make random bytes themselves. Nothing is stored: the key goes back to the
// caller and nowhere else. Agents that can should make the key locally (see /keys and llms.txt).

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("service");
  const service = raw === null ? DEMO_SERVICE : cleanService(raw);
  if (!service) return keyFail(400, "A service name is lowercase letters, numbers, dots or hyphens, up to 48 characters.", "bad-input");
  const key = newKey(service);
  const t = keyTicket(service, keyPass(key));
  return Response.json(
    {
      key,
      ...t,
      next: "Send the call (prompt) from the Agentic Wallet that holds your Agent ID. Then POST {key} to /api/keys/check until state is live.",
    },
    { headers: noStore },
  );
}
