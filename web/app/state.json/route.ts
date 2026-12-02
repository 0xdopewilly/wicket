import { makeChain } from "@/lib/wicket/chain.ts";

export const runtime = "nodejs";
export const revalidate = 30;

const WICKET = (process.env.WICKET_ADDRESS ?? "0x41500a1d0eE72f7b1BA28f05251b0B39c6F4ED02") as `0x${string}`;
const RPCS = (process.env.BSC_RPC ?? "https://bsc-rpc.publicnode.com,https://bsc-dataseed.bnbchain.org").split(",");

export async function GET() {
  const chain = makeChain(WICKET, RPCS);
  const stats = await chain.stats().catch(() => null);
  return Response.json(
    {
      name: "Wicket",
      chainId: 56,
      contract: WICKET,
      agentIdRegistry: "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F",
      deployBlock: Number(process.env.WICKET_DEPLOY_BLOCK ?? 137013511),
      bot: "https://t.me/wicketid_bot",
      skill: "https://getwicket.vercel.app/skill.md",
      humans: stats ? Number(stats.humans) : null,
      seats: stats ? Number(stats.totalSeats) : null,
      updatedAt: new Date().toISOString(),
    },
    { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=120" } },
  );
}
