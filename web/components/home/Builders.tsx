import { SITE } from "@/lib/site.ts";
import { Copy } from "../Copy.tsx";
import sec from "./Section.module.css";
import s from "./Builders.module.css";

const SOL = `interface IWicket {
    function isMember(bytes32 room, address who)
        external view returns (bool);
}

// Only verified humans of one community can claim.
require(
    IWicket(${SITE.contract.slice(0, 10)}…).isMember(ROOM, msg.sender),
    "one human, one claim"
);`;

export function Builders() {
  return (
    <section className={sec.section} id="builders">
      <div className="wrap">
        <div className={sec.head}>
          <h2 className="kicker">
            <span className="islot" data-i="builders" />
            <span>
              <span className="rv">
                <span>Use the guest list</span>
              </span>
              <span className="rv">
                <span>anywhere.</span>
              </span>
            </span>
          </h2>
          <p className="lede" data-up>
            Every seat is public state on BNB Chain. Your airdrop, allowlist or vote can admit <b>one wallet per human</b>{" "}
            of a community with a single view call. Admins get their room tag from <code>/wicket-setup</code>.
          </p>
        </div>
        <div className={sec.cols}>
          <div className={s.card} data-up>
            <div className={s.cardHead}>
              <span>Solidity</span>
              <Copy text={SOL} />
            </div>
            <pre className={s.pre}>{SOL}</pre>
          </div>
          <div className={s.stack}>
            <div className={s.card} data-up>
              <div className={s.cardHead}>
                <span>For agents</span>
                <Copy text={SITE.skill} />
              </div>
              <pre className={s.pre}>{SITE.skill}</pre>
              <p className={s.note}>
                The skill checks the target, value and selector, previews the call, and only sends after the owner confirms.
              </p>
            </div>
            <div className={s.links} data-up>
              {[
                ["llms.txt", "/llms.txt"],
                ["skill.md", "/skill.md"],
                ["state.json", "/state.json"],
                ["Contract source", SITE.bscscan],
                ["GitHub", SITE.github],
              ].map(([k, href]) => (
                <a key={k} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                  {k} <span>↗</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
