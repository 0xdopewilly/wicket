import sec from "./Section.module.css";
import { T } from "@/lib/i18n.tsx";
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
                <span>
                  <T en="Private by design." zh="隐私，从设计开始。" />
                </span>
              </span>
              <span className="rv">
                <span>
                  <T en="Honest about limits." zh="局限，坦白说清。" />
                </span>
              </span>
            </span>
          </h2>
        </div>
        <div className={sec.cols}>
          <div data-up>
            <h3 className={s.h}>
              <T en="Wicket never" zh="Wicket 绝不会" />
            </h3>
            <T
              en={
                <ul className={s.list}>
                  <li>asks anyone to connect a wallet, scan a QR code or type a pairing code;</li>
                  <li>asks for a seed phrase or private key;</li>
                  <li>shows anyone&apos;s wallet or .ai name to other members;</li>
                  <li>holds, moves or approves tokens. The contract has no owner, admin, pause or upgrade;</li>
                  <li>sends anything without the member confirming their agent&apos;s preview.</li>
                </ul>
              }
              zh={
                <ul className={s.list}>
                  <li>要求任何人连接钱包、扫码或输入配对码；</li>
                  <li>索要助记词或私钥；</li>
                  <li>向其他成员展示任何人的钱包地址或 .ai 名字；</li>
                  <li>持有、转移或授权任何代币。合约没有所有者、管理员，不能暂停，也不能升级；</li>
                  <li>在成员确认 Agent 的预览之前发出任何东西。</li>
                </ul>
              }
            />
          </div>
          <div data-up>
            <h3 className={s.h}>
              <T en="Good to know" zh="你应该知道" />
            </h3>
            <T
              en={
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
                  <li>
                    A pending transaction is public, so someone could seat a copied pass first. It costs them their own seat in that
                    community.
                  </li>
                </ul>
              }
              zh={
                <ul className={`${s.list} ${s.soft}`}>
                  <li>席位里只存两个加密标签。外人看不出一个席位属于哪个社区、哪个账号。</li>
                  <li>同一社区的成员共享房间标签，因此能列出房间里有哪些 Agent ID，但看不出每个人用的是哪个账号。</li>
                  <li>运行机器人的一方持有标签密钥，理论上能把账号和钱包对应起来。我们的机器人什么都不存；你也可以用开源代码自己部署。</li>
                  <li>待确认的交易是公开的，有人可能抢先用复制来的通行码入座。代价是他自己在这个社区的席位。</li>
                </ul>
              }
            />
          </div>
        </div>
      </div>
    </section>
  );
}
