import sec from "./Section.module.css";
import { T } from "@/lib/i18n.tsx";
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
                <span>
                  <T en="Moving a seat never" zh="席位可以转走，" />
                </span>
              </span>
              <span className="rv">
                <span>
                  <T en="makes a second account." zh="却变不出第二个号。" />
                </span>
              </span>
            </span>
          </h2>
          <p className="lede" data-up>
            <T
              en={
                <>
                  A seat can move to another account: the holder&apos;s agent calls <b>leave</b> and verifies the new one. The
                  contract remembers every account that ever held a seat, so the old one loses its access. No database, no
                  list of members kept anywhere.
                </>
              }
              zh={
                <>
                  席位可以换到另一个账号：持有人的 Agent 调用 <b>leave</b>，再验证新账号。合约记得每一个曾经持有该席位的账号，所以旧账号会失去权限。没有数据库，任何地方都不保存成员名单。
                </>
              }
            />
          </p>
        </div>
        <div className={s.ledger}>
          {[
            [
              "Telegram",
              "Telegram",
              "The old account is muted the next time it speaks, and that message is deleted. Members from before Wicket was added are never touched.",
              "旧账号下次发言时会被禁言，那条消息也会被删除。添加 Wicket 之前就在群里的成员不受影响。",
            ],
            [
              "Discord",
              "Discord",
              "Every 15 minutes Wicket re-checks everyone with the Wicket Verified role and takes it back where the seat is gone.",
              "Wicket 每 15 分钟复查一遍所有持有 Wicket Verified 身份组的成员，席位不在了就收回身份组。",
            ],
            [
              "Lost Agent ID",
              "Agent ID 不在了",
              "If a seat's wallet no longer has an Agent ID, the seat stops counting. The member's new wallet takes the same seat over with the same instruction.",
              "如果席位所在的钱包不再持有 Agent ID，这个席位就不再有效。成员用新钱包执行同一条指令，即可接管原来的席位。",
            ],
            [
              "Outages",
              "链上故障",
              "If BNB Chain can't be read, Wicket does nothing. Nobody is punished for an RPC failure.",
              "读不到 BNB Chain 时，Wicket 什么也不做。不会有人因为 RPC 故障被误伤。",
            ],
          ].map(([k, kz, v, vz], n) => (
            <div key={k} className={s.row} data-up>
              <span className={s.n}>{String(n + 1).padStart(2, "0")}</span>
              <h3>
                <T en={k} zh={kz} />
              </h3>
              <p>
                <T en={v} zh={vz} />
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
