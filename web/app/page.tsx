import { createPublicClient, fallback, http } from "viem";
import { bsc } from "viem/chains";
import { Hero } from "@/components/home/Hero.tsx";
import { Crowd } from "@/components/home/Crowd.tsx";
import { Rail } from "@/components/home/Rail.tsx";
import { Relock } from "@/components/home/Relock.tsx";
import { Depth } from "@/components/home/Depth.tsx";
import { Builders } from "@/components/home/Builders.tsx";
import { Privacy } from "@/components/home/Privacy.tsx";
import { GetAgentId } from "@/components/home/GetAgentId.tsx";
import { Finale } from "@/components/home/Finale.tsx";
import { Ribbon } from "@/components/home/Ribbon.tsx";
import { Figures } from "@/components/home/Figures.tsx";
import { GateLog } from "@/components/home/GateLog.tsx";
import { ListsTeaser } from "@/components/home/ListsTeaser.tsx";
import { Footer } from "@/components/Footer.tsx";
import { WICKET_ABI } from "@/lib/wicket/abi.ts";
import { SITE } from "@/lib/site.ts";

export const revalidate = 30;

export type Live = { humans: number; seats: number; block: number } | null;

async function live(): Promise<Live> {
  try {
    const rpcs = (process.env.BSC_RPC ?? "https://bsc-rpc.publicnode.com,https://bsc-dataseed.bnbchain.org").split(",");
    const client = createPublicClient({ chain: bsc, transport: fallback(rpcs.map((u) => http(u.trim(), { timeout: 5000 }))) });
    const [humans, seats, block] = await Promise.all([
      client.readContract({ address: SITE.contract, abi: WICKET_ABI, functionName: "humans" }),
      client.readContract({ address: SITE.contract, abi: WICKET_ABI, functionName: "totalSeats" }),
      client.getBlockNumber(),
    ]);
    return { humans: Number(humans), seats: Number(seats), block: Number(block) };
  } catch {
    return null;
  }
}

export default async function Home() {
  const stats = await live();
  return (
    <main>
      <Hero stats={stats} />
      <Ribbon
        label="One human, one seat, proven by Binance Agent ID on BNB Chain. Works in Telegram, Discord and any contract."
        front={["One human", "One seat", "Binance Agent ID", "BNB Chain", "No wallet connect"]}
        back={["Telegram", "Discord", "Any contract", "isMember(room, wallet)"]}
        zh={{
          label: "一人一席，由 BNB Chain 上的 Binance Agent ID 证明。适用于 Telegram、Discord 和任何合约。",
          front: ["一个真人", "一个席位", "Binance Agent ID", "BNB Chain", "无需连接钱包"],
          back: ["Telegram", "Discord", "任何合约", "isMember(room, wallet)"],
        }}
      />
      <Crowd />
      <Rail />
      <Figures />
      <Relock />
      <Depth />
      <ListsTeaser />
      <Builders />
      <GateLog />
      <Privacy />
      <Ribbon
        label="Verify once for about one cent. Alt accounts, sock puppets, raid bots and airdrop farms are out."
        front={["Verify once", "About one cent", "Seat moves, access goes", "Checked on chain"]}
        back={["Alt accounts", "Sock puppets", "Raid bots", "Airdrop farms", "Ban evaders"]}
        zh={{
          label: "验证一次，约一美分。小号、马甲、刷屏机器人和撸毛工作室，统统拦在门外。",
          front: ["验证一次", "约一美分", "席位一走，权限即收", "链上核验"],
          back: ["小号", "马甲号", "刷屏机器人", "撸毛工作室", "封禁后换号"],
        }}
        strike
      />
      <GetAgentId />
      <Finale />
      <Footer />
    </main>
  );
}
