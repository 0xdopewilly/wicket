import type { Live } from "@/app/page.tsx";
import { SITE } from "@/lib/site.ts";
import { T } from "@/lib/i18n.tsx";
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
              <span>
                <T en="One account" zh="一个真人，" />
              </span>
            </span>
            <span className={s.line} style={{ animationDelay: "0.53s" }}>
              <span>
                <T en="per human." zh="一个账号。" />
              </span>
            </span>
          </h2>
          <div className={s.side}>
            <p className={s.copy}>
              <T
                en={
                  <>
                    Wicket lets Telegram groups and Discord servers admit each person once, proven by their{" "}
                    <b>Binance Agent ID</b>. Their own agent takes a seat on BNB Chain with one transaction. No wallet
                    connection, no QR codes.
                  </>
                }
                zh={
                  <>
                    Wicket 让 Telegram 群组和 Discord 服务器每个人只能进一次，凭的是本人的 <b>Binance Agent ID</b>。成员自己的 Agent 在 BNB Chain 上发一笔交易即可入座。无需连接钱包，无需扫码。
                  </>
                }
              />
            </p>
            <div className={s.ctas}>
              <a className="btn btn-yellow" href={SITE.telegramAdd} target="_blank" rel="noreferrer">
                <T en="Add to Telegram" zh="添加到 Telegram" /> <span className="arr">↗</span>
              </a>
              <a className="btn btn-line" href={SITE.discordAdd} target="_blank" rel="noreferrer">
                <T en="Add to Discord" zh="添加到 Discord" /> <span className="arr">↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>
      <StatusBar initial={stats} />
    </section>
  );
}
