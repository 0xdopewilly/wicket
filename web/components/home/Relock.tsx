import sec from "./Section.module.css";
import s from "./Relock.module.css";

export function Relock() {
  return (
    <section className={sec.section} id="relock">
      <div className="wrap">
        <div className={sec.head}>
          <h2 className="kicker">
            <span className="islot" data-i="relock" />
            <span>
              <span className="rv">
                <span>Moving a seat never</span>
              </span>
              <span className="rv">
                <span>makes a second account.</span>
              </span>
            </span>
          </h2>
          <p className="lede" data-up>
            A seat can move to another account: the holder&apos;s agent calls <b>leave</b> and verifies the new one. The
            contract remembers every account that ever held a seat, so the old one loses its access. No database, no
            list of members kept anywhere.
          </p>
        </div>
        <div className={s.ledger}>
          {[
            ["Telegram", "The old account is muted the next time it speaks, and that message is deleted. Members from before Wicket was added are never touched."],
            ["Discord", "Every 15 minutes Wicket re-checks everyone with the Wicket Verified role and takes it back where the seat is gone."],
            ["Lost Agent ID", "If a seat's wallet no longer has an Agent ID, the seat stops counting. The member's new wallet takes the same seat over with the same instruction."],
            ["Outages", "If BNB Chain can't be read, Wicket does nothing. Nobody is punished for an RPC failure."],
          ].map(([k, v], n) => (
            <div key={k} className={s.row} data-up>
              <span className={s.n}>{String(n + 1).padStart(2, "0")}</span>
              <h3>{k}</h3>
              <p>{v}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
