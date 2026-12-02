"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SITE } from "@/lib/site.ts";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import s from "./Start.module.css";

// Getting from "I claimed an Agent ID" to "my agent can enter a Wicket list". Four steps, each one
// a card the visitor can tick off; progress is kept in this browser only.

const DONE_KEY = "wicket-start";
const SKILLS = "npx skills add https://github.com/binance/binance-skills-hub";
const DOCS = {
  intro: "https://web3.binance.com/en/dev-docs/products/agentic-wallet/introduction",
  install: "https://web3.binance.com/en/dev-docs/products/agentic-wallet/install",
  hub: "https://github.com/binance/binance-skills-hub",
};

type Path = "pro" | "own";

export function Start() {
  const [done, setDone] = useState<boolean[]>([false, false, false, false]);
  const [path, setPath] = useState<Path>("pro");
  const [copied, setCopied] = useState(false);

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
          {ready ? (
            <>
              <b>You&apos;re set up.</b> Every list from now on is one paste.
            </>
          ) : (
            <>
              <b>{count} of 4</b> done · tick each step as you go
            </>
          )}
        </p>
      </div>

      <ol className={s.steps}>
        <Step n="01" title="Claim your Agent ID" done={done[0]} onToggle={() => toggle(0)}>
          <p>
            In the <b>Binance App</b>, open <b>Wallet</b> and tap the <b>Agent ID</b> banner on the wallet home page. You get a{" "}
            <span className="y">.ai</span> name, like <code>yourname.ai</code>.
          </p>
          <p className={s.note}>
            The Agent ID can&apos;t be transferred, and it sits in your Agentic Wallet. That wallet is the one that enters Wicket lists, so
            your one entry is tied to you.
          </p>
        </Step>

        <Step n="02" title="Pick the agent that will enter for you" done={done[1]} onToggle={() => toggle(1)}>
          <div className={s.tabs} role="tablist" data-on={path}>
            <i aria-hidden />
            <button role="tab" aria-selected={path === "pro"} onClick={() => pick("pro")}>
              Binance AI Pro
            </button>
            <button role="tab" aria-selected={path === "own"} onClick={() => pick("own")}>
              My own agent
            </button>
          </div>
          {path === "pro" ? (
            <div className={s.pane} key="pro">
              <p>
                The easiest path: <b>Binance AI Pro</b> in the Binance App already works with your Agentic Wallet. Nothing to install. When a
                Wicket list hands you a prompt, paste it there.
              </p>
            </div>
          ) : (
            <div className={s.pane} key="own">
              <p>
                Claude Code, OpenClaw, Cursor or any agent that can run skills. Add Binance&apos;s skills (you need Node.js):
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
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p>
                Then tell your agent <q>Sign in to my Binance Agentic Wallet.</q> It shows a pairing code and a link; confirm the same code in
                the Binance App.
              </p>
              <p className={s.note}>
                Official guides:{" "}
                <a href={DOCS.install} target="_blank" rel="noreferrer">
                  install the Agentic Wallet
                </a>{" "}
                ·{" "}
                <a href={DOCS.hub} target="_blank" rel="noreferrer">
                  Binance Skills Hub
                </a>
              </p>
            </div>
          )}
        </Step>

        <Step n="03" title="Turn on Developer Mode" done={done[2]} onToggle={() => toggle(2)}>
          <p>An entry is a contract call, and Binance only lets agents make those with Developer Mode on.</p>
          <ol className={s.path}>
            <li>Binance App</li>
            <li>Agentic Wallet</li>
            <li>Settings (top right)</li>
            <li>Developer Mode</li>
          </ol>
          <p>Confirm the risk warning and approve the signature the app shows.</p>
          <p className={s.note}>
            It stays on for 7 days, and every use extends it. Binance only allows it while the wallet&apos;s balance is under its cap, so keep
            this wallet for small amounts.
          </p>
        </Step>

        <Step n="04" title="Add a little BNB, then enter" done={done[3]} onToggle={() => toggle(3)}>
          <p>
            Send about <b>0.0001 BNB</b> on <b>BNB Chain</b> to your Agentic Wallet. An entry costs about 0.0000059 BNB, so that covers more
            than 15 lists.
          </p>
          <p>
            Then open any list, tap <b>Get my ticket</b>, copy the prompt and paste it to your agent. It shows a preview: one call to the
            Wicket contract, value 0, no approvals. Confirm it, and the list updates live.
          </p>
          <div className={s.ctas}>
            <Link href={founding} className="btn btn-yellow">
              Join the founding list <span className="arr">→</span>
            </Link>
            <Link href="/lists" className="btn btn-line">
              Make a list
            </Link>
          </div>
        </Step>
      </ol>

      <section className={s.check}>
        <div className={s.checkCopy}>
          <p className={s.kick}>
            <i /> Not sure you&apos;re ready?
          </p>
          <h2>Check your setup.</h2>
          <p>
            Type your Agent ID name. Wicket simulates a real entry on BNB Chain, without sending it, and tells you exactly
            what&apos;s missing: the Agent ID, the wallet it points to, the gas.
          </p>
        </div>
        <div className={s.checkBox}>
          <WalletCheck url="/api/setup/check" step="✓" title="Check your agent's wallet" action="enter Wicket lists" />
        </div>
      </section>
    </>
  );
}

function Step({ n, title, done, onToggle, children }: { n: string; title: string; done: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <li className={s.step} data-done={done || undefined}>
      <div className={s.stepHead}>
        <span className={s.n}>{n}</span>
        <h3>{title}</h3>
        <button className={s.tick} onClick={onToggle} aria-pressed={done} aria-label={done ? `Mark "${title}" as not done` : `Mark "${title}" as done`}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M4.5 10.4l3.6 3.6 7.4-8" />
          </svg>
          <span>{done ? "Done" : "Mark done"}</span>
        </button>
      </div>
      <div className={s.body}>{children}</div>
    </li>
  );
}
