import sec from "./Section.module.css";
import s from "./Privacy.module.css";

export function Privacy() {
  return (
    <section className={sec.section} id="privacy">
      <div className="wrap">
        <div className={sec.head}>
          <h2 className="kicker">
            <span className="islot" data-i="privacy" />
            <span>
              <span className="rv">
                <span>Private by design.</span>
              </span>
              <span className="rv">
                <span>Honest about limits.</span>
              </span>
            </span>
          </h2>
        </div>
        <div className={sec.cols}>
          <div data-up>
            <h3 className={s.h}>Wicket never</h3>
            <ul className={s.list}>
              <li>asks anyone to connect a wallet, scan a QR code or type a pairing code;</li>
              <li>asks for a seed phrase or private key;</li>
              <li>shows anyone&apos;s wallet or .ai name to other members;</li>
              <li>holds, moves or approves tokens. The contract has no owner, admin, pause or upgrade;</li>
              <li>sends anything without the member confirming their agent&apos;s preview.</li>
            </ul>
          </div>
          <div data-up>
            <h3 className={s.h}>Good to know</h3>
            <ul className={`${s.list} ${s.soft}`}>
              <li>
                Seats store two scrambled tags. Outsiders can&apos;t tell which community or which account a seat belongs to.
              </li>
              <li>
                Members of a community share its room tag, so they could list which Agent IDs sit in it, but not which
                account each one uses.
              </li>
              <li>
                Whoever runs the bot holds the tag key and could link accounts to wallets. Ours stores nothing; you can
                run your own from the open source.
              </li>
              <li>A pending transaction is public, so someone could seat a copied pass first. It costs them their own seat in that community.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
