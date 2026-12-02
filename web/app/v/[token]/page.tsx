import type { Metadata } from "next";
import { Verify, type LinkState } from "@/components/verify/Verify.tsx";
import { readLink } from "@/lib/wicket/link.ts";
import { tagSecret } from "@/lib/wicket/seat-env.ts";

// A member's live verify page. The link is signed and personal, so it's never indexed and never
// sent on as a referrer when the member follows a link out (BscScan, Telegram, Discord).

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify · Wicket",
  description: "Take your Wicket seat with your Binance Agent ID.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const secret = tagSecret();
  const r = secret ? readLink(secret, token) : null;
  const state: LinkState = !r ? "unavailable" : r.ok ? "ok" : r.error;
  const platform = r?.ok ? (r.link.p === "t" ? "telegram" : "discord") : undefined;
  return <Verify token={token} initial={state} platform={platform} />;
}
