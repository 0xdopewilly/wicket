import type { Live } from "@/app/page.tsx";
import { SITE } from "@/lib/site.ts";
import { StatusBar } from "./StatusBar.tsx";
import s from "./Hero.module.css";

export function Hero({ stats }: { stats: Live }) {
  return (
    <section className={s.hero}>
      <div className="wrap">
        <h1 className={s.word} aria-label="Wicket">
          <span className={s.l} style={{ animationDelay: "0.05s" }}>W</span>
          <span className={`islot ${s.slot}`} data-i="hero" />
          {"CKET".split("").map((c, n) => (
            <span key={n} className={s.l} style={{ animationDelay: `${0.12 + n * 0.06}s` }}>
              {c}
            </span>
          ))}
        </h1>
        <div className={s.row}>
          <h2 className={s.head}>
            <span className={s.line} style={{ animationDelay: "0.45s" }}>
              <span>One account</span>
            </span>
            <span className={s.line} style={{ animationDelay: "0.53s" }}>
              <span>per human.</span>
            </span>
          </h2>
          <div className={s.side}>
            <p className={s.copy}>
              Wicket lets Telegram groups and Discord servers admit each person once, proven by their{" "}
              <b>Binance Agent ID</b>. Their own agent takes a seat on BNB Chain with one transaction. No wallet
              connection, no QR codes.
            </p>
            <div className={s.ctas}>
              <a className="btn btn-yellow" href={SITE.telegramAdd} target="_blank" rel="noreferrer">
                Add to Telegram <span className="arr">↗</span>
              </a>
              <a className="btn btn-line" href={SITE.discordAdd} target="_blank" rel="noreferrer">
                Add to Discord <span className="arr">↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>
      <StatusBar initial={stats} />
    </section>
  );
}
