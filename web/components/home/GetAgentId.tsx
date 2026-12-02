import sec from "./Section.module.css";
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
                <span>No Agent ID yet?</span>
              </span>
            </span>
          </h2>
          <p className="lede" data-up>
            It takes a minute in the Binance App and costs only BNB gas. Each person can hold one.
          </p>
        </div>
        <ol className={s.steps}>
          {[
            ["Claim your name", "In the Binance App, open Wallet → Agent ID and claim your name.ai. It belongs to your Agentic Wallet and can't be transferred."],
            ["Turn on Developer Mode", "Agentic Wallet → Settings → Developer Mode. It lets your agent preview and send a contract call after you confirm."],
            ["Hand the ticket to your agent", "Paste Wicket's instruction to Binance AI Pro, or to your own agent with the Agentic Wallet skill. Review the preview, then confirm."],
          ].map(([t, b], n) => (
            <li key={t} data-up>
              <span className={s.n}>{n + 1}</span>
              <h3>{t}</h3>
              <p>{b}</p>
            </li>
          ))}
        </ol>
        <a href="/start" className={`btn btn-line ${s.more}`} data-up>
          Full setup guide, with a setup check <span className="arr">→</span>
        </a>
      </div>
    </section>
  );
}
