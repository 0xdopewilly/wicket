"use client";

import { useState } from "react";
import { writeClipboard } from "./clipboard.ts";
import a from "./agent.module.css";

// The instruction a member hands to their agent: the exact prompt, one big copy button, and the
// raw call for anyone who wants to check it by hand.

type Props = {
  step: string;
  title: string;
  prompt: string;
  to: string;
  calldata: string;
  copied: boolean;
  onCopied: () => void;
};

export function PromptCard({ step, title, prompt, to, calldata, copied, onCopied }: Props) {
  return (
    <section className={a.card}>
      <p className={a.step}>
        <b>{step}</b> {title}
      </p>
      <pre className={a.prompt}>{prompt}</pre>
      <button
        className={`btn btn-yellow ${a.copy}`}
        onClick={async () => {
          if (await writeClipboard(prompt)) onCopied();
        }}
        data-done={copied || undefined}
      >
        {copied ? "Copied. Paste it to your agent" : "Copy for my agent"}
      </button>
      <p className={a.hint}>
        Paste it into <b>Binance AI Pro</b>, or any agent with the Agentic Wallet skill. Developer Mode must be on. Your agent shows a
        preview: one call to Wicket, value 0, no approvals. Confirm it.{" "}
        <a href="/start" className={a.startLink}>
          First time? Set up in five minutes
        </a>
      </p>
      <details className={a.raw}>
        <summary>Show the raw call</summary>
        <dl>
          <Field k="Network" v="BNB Chain · binanceChainId 56" />
          <Field k="To" v={to} copy />
          <Field k="Value" v="0" />
          <Field k="inputData" v={calldata} copy />
        </dl>
      </details>
    </section>
  );
}

function Field({ k, v, copy }: { k: string; v: string; copy?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div>
      <dt>{k}</dt>
      <dd>
        <code>{v}</code>
        {copy && (
          <button
            className={a.mini}
            onClick={async () => {
              if (await writeClipboard(v)) {
                setDone(true);
                setTimeout(() => setDone(false), 1400);
              }
            }}
          >
            {done ? "Copied" : "Copy"}
          </button>
        )}
      </dd>
    </div>
  );
}
