import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/site.ts";
import { Dashboard } from "@/components/me/Dashboard.tsx";
import { Footer } from "@/components/Footer.tsx";
import { T } from "@/lib/i18n.tsx";
import s from "./me.module.css";

export const metadata: Metadata = {
  title: "My Wicket · Wicket",
  description: "Everything your Binance Agent ID has on Wicket: your seats, your API keys and your Founding Human badge, read live from BNB Chain.",
  openGraph: {
    images: [OG_IMAGE],
    title: "My Wicket",
    description: "Your seats, API keys and Founding Human badge, read live from BNB Chain.",
    url: "https://getwicket.vercel.app/me",
  },
};

export default function MePage() {
  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <p className={s.eyebrow}>
          <T en="My Wicket" zh="我的 Wicket" />
        </p>
        <h1 className={s.h1}>
          <span className={s.bar} aria-hidden />
          <span>
            <T en="Everything you have on Wicket." zh="你在 Wicket 上的一切。" />
          </span>
        </h1>
        <p className={`lede ${s.lede}`}>
          <T
            en="Your seats, your API keys and your Founding Human badge, read live from BNB Chain for your Agent ID."
            zh="你的席位、API 密钥和创始真人徽章，按你的 Agent ID 从 BNB Chain 实时读取。"
          />
        </p>
      </section>
      <section className={`wrap ${s.body}`}>
        <Dashboard />
      </section>
      <Footer />
    </main>
  );
}
