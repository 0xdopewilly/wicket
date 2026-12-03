"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SITE } from "@/lib/site.ts";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import { useLang } from "@/lib/i18n.tsx";
import s from "./Start.module.css";

// Getting from "I claimed an Agent ID" to "my agent can enter a Wicket list". Four steps, each one
// a card the visitor can tick off; progress is kept in this browser only.

const DONE_KEY = "wicket-start";
// the command Binance's own install guide gives (web3.binance.com dev docs, Agentic Wallet > install)
const SKILLS = "npx skills add binance/binance-skills-hub/skills/binance-web3/binance-agentic-wallet";
const DOCS = {
  install: (zh: boolean) => `https://web3.binance.com/${zh ? "zh-CN" : "en"}/dev-docs/products/agentic-wallet/install`,
  devMode: (zh: boolean) => `https://web3.binance.com/${zh ? "zh-CN" : "en"}/dev-docs/products/agentic-wallet/use-cases/developer-mode`,
  hub: "https://github.com/binance/binance-skills-hub",
};

type Path = "pro" | "own";

export function Start() {
  const [done, setDone] = useState<boolean[]>([false, false, false, false]);
  const [path, setPath] = useState<Path>("pro");
  const [copied, setCopied] = useState(false);
  const { t, zh } = useLang();

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(DONE_KEY) ?? "null") as { done?: boolean[]; path?: Path } | null;
      if (v?.done?.length === 4) setDone(v.done);
      if (v?.path === "own" || v?.path === "pro") setPath(v.path);
    } catch {}
  }, []);

  function save(next: boolean[], p: Path) {
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify({ done: next, path: p }));
    } catch {}
  }
  function toggle(i: number) {
    const next = done.map((d, n) => (n === i ? !d : d));
    setDone(next);
    save(next, path);
  }
  function pick(p: Path) {
    setPath(p);
    save(done, p);
  }

  const count = done.filter(Boolean).length;
  const ready = count === 4;
  const founding = `/l/${SITE.foundingList}`;

  return (
    <>
      <div className={s.progress} data-ready={ready || undefined} aria-live="polite">
        <div className={s.bar}>
          <i style={{ transform: `scaleX(${count / 4})` }} />
        </div>
        <p>
          {ready
            ? t(
                <>
                  <b>You&apos;re set up.</b> Every list from now on is one paste.
                </>,
                <>
                  <b>设置完成。</b>之后每份名单，粘贴一次就能加入。
                </>,
              )
            : t(
                <>
                  <b>{count} of 4</b> done · tick each step as you go
                </>,
                <>
                  <b>已完成 {count} / 4</b> · 每完成一步就勾选
                </>,
              )}
        </p>
      </div>

      <ol className={s.steps}>
        <Step n="01" title={t("Claim your Agent ID", "领取你的 Agent ID")} done={done[0]} onToggle={() => toggle(0)}>
          {t(
            <>
              <p>
                In the <b>Binance App</b>, open <b>Wallet</b> and tap the <b>Agent ID</b> banner on the wallet home page. You get a{" "}
                <span className="y">.ai</span> name, like <code>yourname.ai</code>.
              </p>
              <p className={s.note}>
                The Agent ID can&apos;t be transferred, and it sits in your Agentic Wallet. That wallet is the one that enters Wicket lists,
                so your one entry is tied to you.
              </p>
            </>,
            <>
              <p>
                在 <b>Binance App</b> 中打开<b>钱包</b>，点击钱包首页的 <b>Agent ID</b> 横幅。你会得到一个{" "}
                <span className="y">.ai</span> 名称，例如 <code>yourname.ai</code>。
              </p>
              <p className={s.note}>
                Agent ID 不可转让，它就在你的 Agentic Wallet 里。加入 Wicket 名单用的正是这个钱包，所以你的那一次报名只属于你。
              </p>
            </>,
          )}
        </Step>

        <Step n="02" title={t("Pick the agent that will enter for you", "选一个替你报名的 Agent")} done={done[1]} onToggle={() => toggle(1)}>
          <div className={s.tabs} role="tablist" data-on={path}>
            <i aria-hidden />
            <button role="tab" aria-selected={path === "pro"} onClick={() => pick("pro")}>
              Binance AI Pro
            </button>
            <button role="tab" aria-selected={path === "own"} onClick={() => pick("own")}>
              {t("My own agent", "我自己的 Agent")}
            </button>
          </div>
          {path === "pro" ? (
            <div className={s.pane} key="pro">
              <p>
                {t(
                  <>
                    The easiest path: <b>Binance AI Pro</b> in the Binance App already works with your Agentic Wallet. Nothing to install. When
                    a Wicket list hands you a prompt, paste it there.
                  </>,
                  <>
                    最简单的方式：Binance App 里的 <b>Binance AI Pro</b> 已经能直接使用你的 Agentic Wallet，无需安装任何东西。Wicket
                    名单给你提示词时，粘贴到那里就行。
                  </>,
                )}
              </p>
            </div>
          ) : (
            <div className={s.pane} key="own">
              <p>
                {t(
                  <>Claude Code, OpenClaw, Cursor or any agent that can run skills. Add Binance&apos;s Agentic Wallet skill (needs Node.js 18+):</>,
                  <>Claude Code、OpenClaw、Cursor，或任何能运行 Skills 的 Agent。安装币安的 Agentic Wallet Skill（需要 Node.js 18+）：</>,
                )}
              </p>
              <div className={s.cmd}>
                <code>{SKILLS}</code>
                <button
                  onClick={async () => {
                    if (await writeClipboard(SKILLS)) {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1400);
                    }
                  }}
                >
                  {copied ? t("Copied", "已复制") : t("Copy", "复制")}
                </button>
              </div>
              <p>
                {t(
                  <>
                    Then tell your agent <q>Sign in to my Binance Agentic Wallet.</q> It shows a pairing code and a link; confirm the same code
                    in the Binance App. No Agentic Wallet yet? The same sign-in creates one.
                  </>,
                  <>
                    然后对你的 Agent 说 <q>登录 Binance Agentic Wallet</q>。它会给出一个链接和 6 位配对码，在 Binance App 中核对配对码一致后确认。
                    还没有 Agentic Wallet？同一个登录流程会引导你创建。
                  </>,
                )}
              </p>
              <p className={s.note}>
                {t("Official guides:", "官方指南：")}{" "}
                <a href={DOCS.install(zh)} target="_blank" rel="noreferrer">
                  {t("install the Agentic Wallet", "安装 Agentic Wallet")}
                </a>{" "}
                ·{" "}
                <a href={DOCS.hub} target="_blank" rel="noreferrer">
                  Binance Skills Hub
                </a>
              </p>
            </div>
          )}
        </Step>

        <Step n="03" title={t("Turn on Developer Mode", "开启开发者模式")} done={done[2]} onToggle={() => toggle(2)}>
          <p>
            {t(
              "An entry is a contract call, and Binance only lets agents make those with Developer Mode on.",
              "报名是一次合约调用，而币安只允许 Agent 在开启开发者模式后发起合约调用。",
            )}
          </p>
          <ol className={s.path}>
            <li>Binance App</li>
            <li>{t("Agentic Wallet", "Agentic Wallet 管理页")}</li>
            <li>{t("Settings (top right)", "右上角设置图标")}</li>
            <li>{t("Developer Mode", "开发者模式")}</li>
          </ol>
          <p>{t("Confirm the risk warning and approve the signature the app shows.", "确认风险提示，并批准 App 显示的签名。")}</p>
          <p className={s.note}>
            {t(
              <>
                It stays on for 7 days, and every use extends it. Binance only allows it while the wallet&apos;s balance is under its cap, so
                keep this wallet for small amounts.{" "}
                <a href={DOCS.devMode(zh)} target="_blank" rel="noreferrer">
                  Binance&apos;s guide
                </a>
              </>,
              <>
                开启后有效期 7 天，每次使用都会延长。币安只在钱包余额低于上限时允许开启，所以这个钱包只放小额资金即可。{" "}
                <a href={DOCS.devMode(zh)} target="_blank" rel="noreferrer">
                  币安官方说明
                </a>
              </>,
            )}
          </p>
        </Step>

        <Step n="04" title={t("Add a little BNB, then enter", "转入少量 BNB，然后报名")} done={done[3]} onToggle={() => toggle(3)}>
          {t(
            <>
              <p>
                Send about <b>0.0001 BNB</b> on <b>BNB Chain</b> to your Agentic Wallet. An entry costs about 0.0000059 BNB, so that covers
                more than 15 lists.
              </p>
              <p>
                Then open any list, tap <b>Get my ticket</b>, copy the prompt and paste it to your agent. It shows a preview: one call to the
                Wicket contract, value 0, no approvals. Confirm it, and the list updates live.
              </p>
            </>,
            <>
              <p>
                往你的 Agentic Wallet 转入约 <b>0.0001 BNB</b>（<b>BNB Chain</b> 网络）。一次报名约 0.0000059 BNB，够报 15 份以上的名单。
              </p>
              <p>
                然后打开任意一份名单，点击<b>领取我的入场券</b>，复制提示词并粘贴给你的 Agent。它会显示预览：一次对 Wicket
                合约的调用，金额 0，无任何授权。确认后，名单会实时更新。
              </p>
            </>,
          )}
          <div className={s.ctas}>
            <Link href={founding} className="btn btn-yellow">
              {t("Join the founding list", "加入创始名单")} <span className="arr">→</span>
            </Link>
            <Link href="/lists" className="btn btn-line">
              {t("Make a list", "创建名单")}
            </Link>
          </div>
        </Step>
      </ol>

      <section className={s.check}>
        <div className={s.checkCopy}>
          <p className={s.kick}>
            <i /> {t("Not sure you're ready?", "不确定是否就绪？")}
          </p>
          <h2>{t("Check your setup.", "检查你的设置。")}</h2>
          <p>
            {t(
              "Type your Agent ID name. Wicket simulates a real entry on BNB Chain, without sending it, and tells you exactly what's missing: the Agent ID, the wallet it points to, the gas.",
              "输入你的 Agent ID 名称。Wicket 会在 BNB Chain 上模拟一次真实报名（不会发送），并准确告诉你还缺什么：Agent ID、它指向的钱包，还是 Gas 费。",
            )}
          </p>
        </div>
        <div className={s.checkBox}>
          <WalletCheck
            url="/api/setup/check"
            step="✓"
            title={t("Check your agent's wallet", "检查你的 Agent 钱包")}
            action={t("enter Wicket lists", "加入 Wicket 名单")}
          />
        </div>
      </section>
    </>
  );
}

function Step({ n, title, done, onToggle, children }: { n: string; title: string; done: boolean; onToggle: () => void; children: React.ReactNode }) {
  const { t } = useLang();
  return (
    <li className={s.step} data-done={done || undefined}>
      <div className={s.stepHead}>
        <span className={s.n}>{n}</span>
        <h3>{title}</h3>
        <button
          className={s.tick}
          onClick={onToggle}
          aria-pressed={done}
          aria-label={done ? t(`Mark "${title}" as not done`, `将“${title}”标记为未完成`) : t(`Mark "${title}" as done`, `将“${title}”标记为已完成`)}
        >
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M4.5 10.4l3.6 3.6 7.4-8" />
          </svg>
          <span>{done ? t("Done", "已完成") : t("Mark done", "标记完成")}</span>
        </button>
      </div>
      <div className={s.body}>{children}</div>
    </li>
  );
}
