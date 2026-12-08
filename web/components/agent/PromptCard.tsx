"use client";

import { useState } from "react";
import { writeClipboard } from "./clipboard.ts";
import { useLang } from "@/lib/i18n.tsx";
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
  /** Name of the contract the call goes to, when it isn't Wicket itself. */
  target?: { en: string; zh: string };
};

export function PromptCard({ step, title, prompt, to, calldata, copied, onCopied, target }: Props) {
  const { t } = useLang();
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
        {copied ? t("Copied. Paste it to your agent", "已复制，粘贴给你的 Agent") : t("Copy for my agent", "复制给我的 Agent")}
      </button>
      <p className={a.hint}>
        {t(
          <>
            Paste it into <b>Binance AI Pro</b>, or any agent with the Agentic Wallet skill. Developer Mode must be on. Your agent shows a
            preview: one call to {target?.en ?? "Wicket"}, value 0, no approvals. Confirm it.
          </>,
          <>
            粘贴到 <b>Binance AI Pro</b>，或任何装有 Agentic Wallet Skill 的 Agent。需要先开启开发者模式。你的 Agent 会显示预览：一次对
            {target?.zh ?? "Wicket"} 的合约调用，金额 0，无任何授权。确认即可。
          </>,
        )}{" "}
        <a href="/start" className={a.startLink}>
          {t("First time? Set up in five minutes", "第一次用？五分钟完成设置")}
        </a>
      </p>
      <details className={a.raw}>
        <summary>{t("Show the raw call", "查看原始调用")}</summary>
        <dl>
          <Field k={t("Network", "网络")} v="BNB Chain · binanceChainId 56" />
          <Field k={t("To", "目标合约")} v={to} copy />
          <Field k={t("Value", "金额")} v="0" />
          <Field k="inputData" v={calldata} copy />
        </dl>
      </details>
    </section>
  );
}

function Field({ k, v, copy }: { k: string; v: string; copy?: boolean }) {
  const [done, setDone] = useState(false);
  const { t } = useLang();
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
            {done ? t("Copied", "已复制") : t("Copy", "复制")}
          </button>
        )}
      </dd>
    </div>
  );
}
