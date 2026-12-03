import Link from "next/link";
import { SITE, short } from "@/lib/site.ts";
import s from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={s.foot}>
      <div className={`wrap ${s.grid}`}>
        <div className={s.brand}>
          <p className={s.name}>
            <span className={s.mark} /> Wicket
          </p>
          <p className={s.small}>One account per human, proven by Agent ID on BNB Chain.</p>
        </div>
        <nav className={s.col} aria-label="Product">
          <a href={SITE.telegram} target="_blank" rel="noreferrer">Telegram bot</a>
          <a href={SITE.discordAdd} target="_blank" rel="noreferrer">Discord app</a>
          <Link href="/start">Get started</Link>
          <Link href="/lists">Lists</Link>
          <Link href="/docs">Docs</Link>
          <Link href="/#how">How it works</Link>
        </nav>
        <nav className={s.col} aria-label="Proof">
          <a href={SITE.bscscan} target="_blank" rel="noreferrer">Contract {short(SITE.contract)}</a>
          <a href={SITE.sourcify} target="_blank" rel="noreferrer">Sourcify</a>
          <a href={SITE.github} target="_blank" rel="noreferrer">GitHub · MIT</a>
          <a href="/state.json">state.json</a>
          <Link href="/judges">For judges</Link>
        </nav>
      </div>
      <div className={`wrap ${s.legal}`}>
        <span>Wicket is an independent open-source project, not made, endorsed or run by Binance.</span>
        <span>No tokens, no fees, no custody.</span>
      </div>
    </footer>
  );
}
