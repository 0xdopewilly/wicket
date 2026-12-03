import sec from "./Section.module.css";
import { T } from "@/lib/i18n.tsx";
import s from "./GetAgentId.module.css";

export function GetAgentId() {
  return (
    <section className={sec.section} id="agent-id">
      <div className="wrap">
        <div className={sec.head}>
          <h2 className="kicker">
            <span className="islot dashed" data-i="agent-id" />
            <span>
              <span className="rv">
                <span>
                  <T en="No Agent ID yet?" zh="还没有 Agent ID？" />
                </span>
              </span>
            </span>
          </h2>
          <p className="lede" data-up>
            <T
              en="It takes a minute in the Binance App and costs only BNB gas. Each person can hold one."
              zh="在 Binance App 里一分钟就能领好，只花一点 BNB Gas 费。每人只能持有一个。"
            />
          </p>
        </div>
        <ol className={s.steps}>
          {[
            [
              "Claim your name",
              "领取你的名字",
              "In the Binance App, open Wallet → Agent ID and claim your name.ai. It belongs to your Agentic Wallet and can't be transferred.",
              "在 Binance App 里打开 钱包 → Agent ID，领取你的 name.ai。它归属于你的 Agentic Wallet，不能转让。",
            ],
            [
              "Turn on Developer Mode",
              "开启开发者模式",
              "Agentic Wallet → Settings → Developer Mode. It lets your agent preview and send a contract call after you confirm.",
              "Agentic Wallet 管理页 → 右上角设置图标 → 开发者模式。开启后，你的 Agent 可以预览合约调用，并在你确认后发出。",
            ],
            [
              "Hand the ticket to your agent",
              "把入场券交给 Agent",
              "Paste Wicket's instruction to Binance AI Pro, or to your own agent with the Agentic Wallet skill. Review the preview, then confirm.",
              "把 Wicket 的指令粘贴给 Binance AI Pro，或装了 Agentic Wallet Skill 的自用 Agent。看过预览，再确认。",
            ],
          ].map(([t, tz, b, bz], n) => (
            <li key={t} data-up>
              <span className={s.n}>{n + 1}</span>
              <h3>
                <T en={t} zh={tz} />
              </h3>
              <p>
                <T en={b} zh={bz} />
              </p>
            </li>
          ))}
        </ol>
        <a href="/start" className={`btn btn-line ${s.more}`} data-up>
          <T en="Full setup guide, with a setup check" zh="完整设置指南，附带设置自检" /> <span className="arr">→</span>
        </a>
      </div>
    </section>
  );
}
