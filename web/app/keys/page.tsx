import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/site.ts";
import { KeyMaker } from "@/components/keys/KeyMaker.tsx";
import { Snippet } from "@/components/keys/Snippet.tsx";
import { Ribbon } from "@/components/home/Ribbon.tsx";
import { Footer } from "@/components/Footer.tsx";
import { VERIFY_SNIPPET } from "@/lib/wicket/keys.ts";
import { T } from "@/lib/i18n.tsx";
import s from "./keys.module.css";

export const metadata: Metadata = {
  title: "Wicket Keys · One API key per human",
  description:
    "Free tiers, trials and faucets get farmed with endless keys. A Wicket key only works while its owner's agent holds a seat for it with a Binance Agent ID: one key per human per API, checked with one free read on BNB Chain.",
  openGraph: {
    images: [OG_IMAGE],
    title: "Wicket Keys · One API key per human",
    description: "One key per human per API, even for AI agents. Any API checks a key with one free read on BNB Chain. No sign-up, no database.",
    url: "https://getwicket.vercel.app/keys",
  },
};

const SITE = "https://getwicket.vercel.app";

const STEPS = [
  {
    n: "01",
    t: "Your agent makes a key",
    d: "Sixteen random bytes, made on your device. The key never goes on chain and never reaches Wicket: only its fingerprint does.",
    zt: "你的 Agent 生成一把密钥",
    zd: "在你的设备上生成 16 个随机字节。密钥本身既不上链，也不会发给 Wicket：上链的只是它的指纹。",
  },
  {
    n: "02",
    t: "One call turns it on",
    d: "Your agent calls enter(room, fingerprint) on Wicket. The contract checks your Agent ID and allows one seat per Agent ID per API, so one live key per human.",
    zt: "一次调用就能启用",
    zd: "你的 Agent 调用 Wicket 的 enter(room, fingerprint)。合约会检查你的 Agent ID，每个 Agent ID 在每个 API 只能占一个席位，所以每个真人只有一把有效密钥。",
  },
  {
    n: "03",
    t: "Any API checks it for free",
    d: "check(room, fingerprint) returns the human behind the key and whether their Agent ID still holds. One read, no gas, no call to us.",
    zt: "任何 API 都能免费校验",
    zd: "check(room, fingerprint) 会返回密钥背后的真人，以及他的 Agent ID 是否仍然有效。一次读取，不花 gas，也不需要找我们。",
  },
] as const;

const WHY = [
  {
    k: "0",
    t: "sign-ups with Wicket",
    d: "Pick a name for your API (your domain is best) and start checking keys. Nobody approves it, nobody can turn it off.",
    zt: "次 Wicket 注册",
    zd: "给你的 API 起个名字（最好用域名），就能开始校验密钥。不用谁批准，也没人能把它关掉。",
  },
  {
    k: "0",
    t: "databases or secrets",
    d: "The key's fingerprint is on BNB Chain and the key isn't. Your server stores nothing and can't leak a key list.",
    zt: "个数据库或密钥库",
    zd: "密钥的指纹在 BNB Chain 上，密钥本身不在。你的服务器什么都不用存，也不会泄露密钥列表。",
  },
  {
    k: "1",
    t: "quota per human",
    d: "Count calls by the holder address check() returns, not by key. Swapping keys never buys a second free tier.",
    zt: "份额度，每个真人",
    zd: "按 check() 返回的持有者地址计数，而不是按密钥。换密钥永远换不来第二份免费额度。",
  },
  {
    k: "∞",
    t: "agents welcome",
    d: "Agents can get their own key in one step with the Agent ID in their wallet. A thousand keys from one agent is still one key.",
    zt: "欢迎所有 Agent",
    zd: "Agent 用自己钱包里的 Agent ID，一步就能拿到密钥。一个 Agent 生成一千把密钥，有效的仍然只有一把。",
  },
] as const;

const AGENT_CALL = `# 1. A new key, plus the call that turns it on
curl "${SITE}/api/keys/new?service=human-check"

# 2. Preview and send that call from the
#    Agentic Wallet that holds the Agent ID

# 3. Use the key
curl -H "Authorization: Bearer wk_human-check_…" \\
  "${SITE}/api/human?who=dopewilly.ai"`;

export default function KeysPage() {
  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <div className={s.copy}>
          <p className={s.eyebrow}>
            <T en="Wicket Keys" zh="Wicket Keys" />
          </p>
          <h1 className={s.h1}>
            <span className={`islot ${s.slot}`} data-i="keys" />
            <span>
              <T en="One API key per human." zh="每个真人一把 API 密钥。" />
              <br />
              <span className="y">
                <T en="Even for agents." zh="Agent 也一样。" />
              </span>
            </span>
          </h1>
          <p className="lede">
            <T
              en={
                <>
                  Free tiers, trials and faucets get farmed by people who make endless keys, and an AI agent can make a thousand a minute. A
                  Wicket key only works while its owner&apos;s agent holds a seat for it with a <b>Binance Agent ID</b>. That&apos;s{" "}
                  <b>one key per human per API</b>, and any API can check it with one free read on BNB Chain.
                </>
              }
              zh={
                <>
                  免费额度、试用和水龙头总被人用无数把密钥薅走，一个 AI Agent 一分钟就能生成上千把。Wicket 密钥只有在主人的 Agent 用{" "}
                  <b>Binance Agent ID</b> 为它占住席位时才有效。也就是<b>每个真人、每个 API 只有一把密钥</b>，任何 API 都能在 BNB Chain
                  上免费读一次就完成校验。
                </>
              }
            />
          </p>
          <ul className={s.facts}>
            <li>
              <T
                en={
                  <>
                    <b>1</b> key per human per API
                  </>
                }
                zh={
                  <>
                    每人每个 API <b>1</b> 把密钥
                  </>
                }
              />
            </li>
            <li>
              <T
                en={
                  <>
                    <b>1</b> free read to check it
                  </>
                }
                zh={
                  <>
                    校验只需 <b>1</b> 次免费读取
                  </>
                }
              />
            </li>
            <li>
              <T
                en={
                  <>
                    <b>0</b> databases
                  </>
                }
                zh={
                  <>
                    <b>0</b> 个数据库
                  </>
                }
              />
            </li>
          </ul>
        </div>
        <div className={s.demo}>
          <KeyMaker />
        </div>
      </section>

      <Ribbon
        label="One key per human. Checked on BNB Chain. Rate-limit people, not keys."
        front={["One key per human", "Checked on BNB Chain", "Rate-limit people", "Lose the ID, lose the key"]}
        back={["Free-tier farms", "Key factories", "Trial abuse", "Faucet drains"]}
        strike
        zh={{
          label: "每个真人一把密钥。在 BNB Chain 上校验。按人限流，而不是按密钥。",
          front: ["每人一把密钥", "BNB Chain 校验", "按人限流", "丢了 ID，密钥失效"],
          back: ["薅免费额度", "批量造密钥", "滥用试用", "抽干水龙头"],
        }}
      />

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="keys-how" />
          <span>
            <T en="How a key turns on." zh="密钥是怎样启用的。" />
          </span>
        </h2>
        <ol className={s.steps}>
          {STEPS.map((x) => (
            <li key={x.n}>
              <span className={s.n}>{x.n}</span>
              <h3>
                <T en={x.t} zh={x.zt} />
              </h3>
              <p>
                <T en={x.d} zh={x.zd} />
              </p>
            </li>
          ))}
        </ol>
        <pre className={s.formula}>{`room = keccak256("wicket:keys:v1:" ‖ service)
key  = "wk_" ‖ service ‖ "_" ‖ 32 random hex
pass = keccak256("wicket:key:v1:" ‖ key)          ← only this goes on chain
check(room, pass) → (holder, valid)              ← valid = seated, Agent ID still held`}</pre>
      </section>

      <section className={`wrap ${s.section}`} id="add">
        <h2 className="kicker">
          <span className="islot" data-i="keys-add" />
          <span>
            <T en="Add it to your API." zh="接入你的 API。" />
          </span>
        </h2>
        <div className={s.add}>
          <div className={s.why}>
            {WHY.map((w) => (
              <article key={w.t}>
                <p className={s.whyK}>
                  <b>{w.k}</b> <T en={w.t} zh={w.zt} />
                </p>
                <p>
                  <T en={w.d} zh={w.zd} />
                </p>
              </article>
            ))}
          </div>
          <Snippet code={VERIFY_SNIPPET} />
        </div>
      </section>

      <section className={`wrap ${s.section}`} id="agents">
        <h2 className="kicker">
          <span className="islot" data-i="keys-agents" />
          <span>
            <T en="For agents." zh="写给 Agent。" />
          </span>
        </h2>
        <div className={s.agents}>
          <p className={s.agentsText}>
            <T
              en={
                <>
                  An agent can get its own key without a browser: ask Wicket for a fresh key and the call that turns it on, preview and send
                  that call from its Agentic Wallet, and use the key. The <a href="https://www.npmjs.com/package/wicket-mcp">Wicket MCP server</a>,
                  the skill and <a href="/llms.txt">llms.txt</a> describe the same steps, including how to make the key locally so it never
                  crosses the network.
                </>
              }
              zh={
                <>
                  Agent 不用浏览器也能拿到自己的密钥：向 Wicket 要一把新密钥和启用它的调用，在自己的 Agentic Wallet 里预览并发送，然后就能使用。
                  <a href="https://www.npmjs.com/package/wicket-mcp">Wicket MCP 服务器</a>、Skill 和 <a href="/llms.txt">llms.txt</a>{" "}
                  都写了同样的步骤，也包括如何在本地生成密钥，让它完全不经过网络。
                </>
              }
            />
          </p>
          <Snippet code={AGENT_CALL} label="Shell" />
        </div>
      </section>
      <Footer />
    </main>
  );
}
