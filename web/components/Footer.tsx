import Link from "next/link";
import { SITE, short } from "@/lib/site.ts";
import { T } from "@/lib/i18n.tsx";
import s from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={s.foot}>
      <div className={`wrap ${s.grid}`}>
        <div className={s.brand}>
          <p className={s.name}>
            <span className={s.mark} /> Wicket
          </p>
          <p className={s.small}>
            <T en="One account per human, proven by Agent ID on BNB Chain." zh="一人一号，由 BNB Chain 上的 Agent ID 证明。" />
          </p>
        </div>
        <nav className={s.col} aria-label="Product">
          <a href={SITE.video} target="_blank" rel="noreferrer"><T en="Demo video" zh="演示视频" /></a>
          <a href={SITE.telegram} target="_blank" rel="noreferrer"><T en="Telegram bot" zh="Telegram 机器人" /></a>
          <a href={SITE.discordAdd} target="_blank" rel="noreferrer"><T en="Discord app" zh="Discord 应用" /></a>
          <Link href="/start"><T en="Get started" zh="快速上手" /></Link>
          <Link href="/lists"><T en="Lists" zh="名单" /></Link>
          <Link href="/keys"><T en="Keys" zh="密钥" /></Link>
          <Link href="/humans"><T en="Founding Humans" zh="创始真人" /></Link>
          <Link href="/me"><T en="My Wicket" zh="我的 Wicket" /></Link>
          <Link href="/docs"><T en="Docs" zh="文档" /></Link>
          <Link href="/#how"><T en="How it works" zh="工作原理" /></Link>
        </nav>
        <nav className={s.col} aria-label="Proof">
          <a href={SITE.bscscan} target="_blank" rel="noreferrer"><T en="Contract" zh="合约" /> {short(SITE.contract)}</a>
          <a href={SITE.sourcify} target="_blank" rel="noreferrer">Sourcify</a>
          <a href={SITE.github} target="_blank" rel="noreferrer">GitHub · MIT</a>
          <a href="/state.json">state.json</a>
          <Link href="/judges"><T en="For judges" zh="评委页" /></Link>
        </nav>
      </div>
      <div className={`wrap ${s.legal}`}>
        <span>
          <T
            en="Wicket is an independent open-source project, not made, endorsed or run by Binance."
            zh="Wicket 是独立的开源项目，并非由币安开发、背书或运营。"
          />
        </span>
        <span>
          <T en="No tokens, no fees, no custody." zh="不发币，不收费，不托管资产。" />
        </span>
      </div>
    </footer>
  );
}
