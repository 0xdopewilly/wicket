"use client";

import { useEffect, useState } from "react";
import type { ApiError, Preflight } from "@/lib/wicket/seat-types.ts";
import { useLang } from "@/lib/i18n.tsx";
import a from "./agent.module.css";

// Optional preflight: the member names their Agent ID (or pastes a wallet) and Wicket runs the
// same transaction against BNB Chain without sending it.

const WHO_KEY = "wicket-who";

// API errors in Chinese, by code; anything unmapped shows the server's English.
const ERR_ZH: Record<string, string> = {
  "bad-input": "请输入 Agent ID 名称或钱包地址。",
  "slow-down": "请稍等一秒再检查。",
  unavailable: "BNB Chain 暂时没有响应，请重试。",
  expired: "此链接已过期。请在群里再点一次 Verify 获取新链接。",
  "bad-link": "此验证链接无效。请在群里再点一次 Verify。",
  "bad-list": "这个名单链接无效，请确认复制完整。",
  closed: "这份名单已截止。",
};

type Props = {
  url: string;
  step?: string;
  extra?: Record<string, string>;
  /** Card title, already in the page's language; the verify and list pages call it optional. */
  title?: string;
  /** What "ready" means here, in the page's language: "get on the list" / "加入这份名单". It fills
   *  "… can {action} for about X BNB." and "…可以{action}，约需 X BNB。" */
  action?: string;
};

export function WalletCheck({ url, step = "2", extra, title, action }: Props) {
  const { t, lang } = useLang();
  const heading = title ?? t("Optional: check your agent's wallet first", "可选：先检查一下你的 Agent 钱包");
  const doing = action ?? t("take the seat", "入座");
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Preflight | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(WHO_KEY);
      if (saved) setWho(saved);
    } catch {}
  }, []);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const q = who.trim();
    if (!q) return;
    setBusy(true);
    setErr(null);
    try {
      localStorage.setItem(WHO_KEY, q);
    } catch {}
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...extra, who: q, lang }) });
      const j = (await r.json()) as Preflight | ApiError;
      if (!r.ok) {
        const e = j as ApiError;
        setErr(lang === "zh" ? (ERR_ZH[e.code] ?? e.error) : e.error);
      } else setRes(j as Preflight);
    } catch {
      setErr(t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={a.card}>
      <p className={a.step}>
        <b>{step}</b> {heading}
      </p>
      <p className={a.hint}>
        {t(
          "Type your Agent ID name or wallet address. Wicket runs the same transaction against BNB Chain without sending it and tells you what your agent will see.",
          "输入你的 Agent ID 名称或钱包地址。Wicket 会在 BNB Chain 上模拟同一笔交易（不会发送），并告诉你 Agent 将看到什么结果。",
        )}
      </p>
      <form className={a.form} onSubmit={run}>
        <input
          value={who}
          onChange={(e) => setWho(e.target.value)}
          placeholder={t("yourname.ai or 0x…", "yourname.ai 或 0x…")}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label={t("Agent ID name or wallet address", "Agent ID 名称或钱包地址")}
        />
        <button className="btn btn-line" disabled={busy}>
          {busy ? t("Checking", "检查中") : t("Check", "检查")}
        </button>
      </form>
      {err && <p className={a.bad}>{err}</p>}
      {res && (
        <ol className={a.checks} key={JSON.stringify(res.checks)}>
          {res.checks.map((c, n) => (
            <li key={c.key} data-ok={c.ok || undefined} style={{ ["--n" as string]: n }}>
              <span className={a.mark}>{c.ok ? "✓" : "✕"}</span>
              <span>
                <b>{c.label}</b>
                <small>{c.detail}</small>
              </span>
            </li>
          ))}
          <li className={a.verdict} data-ok={res.ready || undefined} style={{ ["--n" as string]: res.checks.length }}>
            {res.ready
              ? t(
                  `Ready. ${res.handle ? `${res.handle}.ai` : "This wallet"} can ${doing}${res.costBnb ? ` for about ${res.costBnb} BNB` : ""}.`,
                  `已就绪。${res.handle ? `${res.handle}.ai ` : "这个钱包"}可以${doing}${res.costBnb ? `，约需 ${res.costBnb} BNB` : ""}。`,
                )
              : t("Not ready yet. Fix the first ✕, then check again.", "还没就绪。先解决第一个 ✕，再检查一次。")}
          </li>
        </ol>
      )}
    </section>
  );
}
