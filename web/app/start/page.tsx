import type { Metadata } from "next";
import { Start } from "@/components/start/Start.tsx";
import { Footer } from "@/components/Footer.tsx";
import { SITE, short, OG_IMAGE } from "@/lib/site.ts";
import { T } from "@/lib/i18n.tsx";
import s from "./start.module.css";

export const metadata: Metadata = {
  title: "Start · Get on a Wicket list",
  description:
    "From Binance Agent ID to your first Wicket entry: claim the ID, pick your agent, turn on Developer Mode, add a little BNB. About five minutes, once.",
  openGraph: {
    images: [OG_IMAGE],
    title: "Get on a Wicket list in four steps",
    description: "Claim your Binance Agent ID, pick your agent, turn on Developer Mode, add a little BNB. Then every list is one paste.",
    url: "https://getwicket.vercel.app/start",
  },
};

const FAQ = [
  {
    q: "My agent says Developer Mode is off.",
    a: "Turn it on in step 03. It lasts 7 days and each use extends it, so if you haven't entered anything for a week it may have expired. Turn it on again the same way.",
    qz: "我的 Agent 说开发者模式没开。",
    az: "按第 03 步开启。开发者模式有效期 7 天，每次使用都会延长；如果一周没用，它可能已经过期，按同样的方式重新开启即可。",
  },
  {
    q: "It says there isn't enough BNB for gas.",
    a: "Your Agentic Wallet needs a little BNB on BNB Chain (not on another network). About 0.0001 BNB covers more than 15 entries.",
    qz: "提示 BNB 不够付 Gas 费。",
    az: "你的 Agentic Wallet 需要在 BNB Chain 上有少量 BNB（不是其他网络）。约 0.0001 BNB 就够报名 15 次以上。",
  },
  {
    q: "Wicket says this Agent ID already has a seat.",
    a: "That's the rule doing its job: one entry per Agent ID on each list. Your first entry counts; a second account can't add another.",
    qz: "Wicket 说这个 Agent ID 已经有席位了。",
    az: "这正是规则在起作用：每份名单，一个 Agent ID 只能报名一次。你的第一次报名有效，第二个账号无法再报。",
  },
  {
    q: "Is it safe to send?",
    a: `An entry is one call to the Wicket contract (${short(SITE.contract)}, verified on BscScan) with value 0: no tokens move, nothing is approved, and your agent shows you the preview before you confirm.`,
    qz: "发送安全吗？",
    az: `一次报名就是对 Wicket 合约（${short(SITE.contract)}，已在 BscScan 验证）的一次合约调用，金额为 0：不转移任何代币，不做任何授权，确认之前你的 Agent 会先给你看预览。`,
  },
  {
    q: "What does Wicket learn about me?",
    a: "Only what an entry puts on BNB Chain: your Agentic Wallet address, your .ai name and the handle you choose for the list. No email, no phone number, no login.",
    qz: "Wicket 会知道我的哪些信息？",
    az: "只有报名写到 BNB Chain 上的内容：你的 Agentic Wallet 地址、你的 .ai 名称，以及你为名单填写的昵称。没有邮箱，没有手机号，也不用登录。",
  },
  {
    q: "I don't have the Binance App.",
    a: "You'll need it: the Agent ID is claimed there, and it's how Wicket knows each entry is a different person.",
    qz: "我没有 Binance App。",
    az: "需要下载：Agent ID 要在 Binance App 里领取，Wicket 正是靠它确认每条报名来自不同的人。",
  },
] as const;

export default function StartPage() {
  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <h1 className={s.h1}>
          <span className={`islot ${s.slot}`} data-i="start" />
          <T
            en={
              <span>
                Get on a list
                <br />
                <span className="y">in four steps.</span>
              </span>
            }
            zh={
              <span>
                四步，
                <br />
                <span className="y">加入名单。</span>
              </span>
            }
          />
        </h1>
        <p className="lede">
          <T
            en={
              <>
                Wicket needs three things from you: a <b>Binance Agent ID</b>, an <b>agent</b> that can use your Agentic Wallet, and a
                little <b>BNB</b> for gas. It takes about five minutes, once. After that, every list is one paste.
              </>
            }
            zh={
              <>
                Wicket 只需要三样东西：一个 <b>Binance Agent ID</b>，一个能使用你 Agentic Wallet 的 <b>Agent</b>，以及少量用作 Gas
                费的 <b>BNB</b>。只需设置一次，大约五分钟。之后每份名单，粘贴一次就能加入。
              </>
            }
          />
        </p>
        <ul className={s.facts}>
          <li>
            <b>~5</b> <T en="minutes, once" zh="分钟，一次设置" />
          </li>
          <li>
            <b>0</b> <T en="tokens or approvals" zh="代币转移或授权" />
          </li>
          <li>
            <b>1</b> <T en="entry per Agent ID" zh="次报名 / 每个 Agent ID" />
          </li>
        </ul>
      </section>

      <section className={`wrap ${s.main}`}>
        <Start />
      </section>

      <section className={`wrap ${s.faq}`}>
        <h2 className="kicker">
          <span className="islot" data-i="start-faq" />
          <span>
            <T en="If something stops you." zh="遇到问题？" />
          </span>
        </h2>
        <div className={s.qs}>
          {FAQ.map((f) => (
            <details key={f.q} className={s.q}>
              <summary>
                <T en={f.q} zh={f.qz} />
                <i aria-hidden />
              </summary>
              <p>
                <T en={f.a} zh={f.az} />
              </p>
            </details>
          ))}
        </div>
      </section>
      <Footer />
    </main>
  );
}
