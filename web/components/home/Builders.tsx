import { SITE } from "@/lib/site.ts";
import { T } from "@/lib/i18n.tsx";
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
                <span>
                  <T en="Use the guest list" zh="这份宾客名单，" />
                </span>
              </span>
              <span className="rv">
                <span>
                  <T en="anywhere." zh="哪里都能用。" />
                </span>
              </span>
            </span>
          </h2>
          <p className="lede" data-up>
            <T
              en={
                <>
                  Every seat is public state on BNB Chain. Your airdrop, allowlist or vote can admit <b>one wallet per human</b>{" "}
                  of a community with a single view call. Admins get their room tag from <code>/wicket-setup</code>.
                </>
              }
              zh={
                <>
                  每个席位都是 BNB Chain 上的公开状态。你的空投、白名单或投票，只需一次 view 调用，就能做到社区里<b>一人只放行一个钱包</b>。管理员用 <code>/wicket-setup</code> 获取自己的房间标签。
                </>
              }
            />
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
                <span>
                  <T en="For agents" zh="给 Agent 用" />
                </span>
                <Copy text={SITE.skill} />
              </div>
              <pre className={s.pre}>{SITE.skill}</pre>
              <p className={s.note}>
                <T
                  en="The skill checks the target, value and selector, previews the call, and only sends after the owner confirms."
                  zh="这个 Skill 会核对目标合约、金额和函数选择器，先预览调用，只有钱包主人确认后才发送。"
                />
              </p>
            </div>
            <div className={s.links} data-up>
              {[
                ["llms.txt", "llms.txt", "/llms.txt"],
                ["skill.md", "skill.md", "/skill.md"],
                ["state.json", "state.json", "/state.json"],
                ["Contract source", "合约源码", SITE.bscscan],
                ["GitHub", "GitHub", SITE.github],
              ].map(([k, kz, href]) => (
                <a key={k} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                  <T en={k} zh={kz} /> <span>↗</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
