"use client";

import { useState } from "react";
import { PromptCard } from "@/components/agent/PromptCard.tsx";
import { useLang } from "@/lib/i18n.tsx";
import type { Eligibility } from "@/lib/wicket/humans.ts";
import s from "./humans.module.css";

// Mint a Founding Human badge: check you're on the founding list, then hand your agent one call.

export function MintCard({ prompt, to, calldata, listUrl }: { prompt: string; to: string; calldata: string; listUrl: string }) {
  const { t } = useLang();
  const [who, setWho] = useState("");
  const [res, setRes] = useState<Eligibility | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!who.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/humans/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ who: who.trim() }) });
      const j = await r.json();
      if (!r.ok) setErr(j.error);
      else setRes(j as Eligibility);
    } catch {
      setErr(t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.mint}>
      <section className={s.card}>
        <p className={s.step}>
          <b>1</b> {t("Get on the founding list", "加入创始名单")}
        </p>
        <p className={s.sub}>
          {t(
            "Only people on the Wicket founding list can mint, once each. Your agent joins it with one call. Already on it? Check below.",
            "只有 Wicket 创始名单上的人才能铸造，每人一次。你的 Agent 一次调用就能加入。已经在名单上？在下面查一下。",
          )}
        </p>
        <a className="btn btn-yellow" href={listUrl}>
          {t("Open the founding list", "打开创始名单")} <span className="arr">→</span>
        </a>
        <form className={s.ask} onSubmit={run}>
          <input value={who} onChange={(e) => setWho(e.target.value)} placeholder={t("yourname.ai or 0x…", "yourname.ai 或 0x…")} spellCheck={false} autoCapitalize="off" maxLength={100} />
          <button className={s.check} disabled={busy || !who.trim()}>
            {busy ? t("Checking…", "检查中…") : t("Can I mint?", "我能铸造吗？")}
          </button>
        </form>
        {err && <p className={s.err}>{err}</p>}
        {res && (
          <p className={s.verdict} data-ok={(res.onList && !res.minted) || undefined}>
            {res.minted
              ? t(`${res.name ?? "This wallet"} already holds Founding Human #${res.minted}.`, `${res.name ?? "这个钱包"} 已持有创始真人 #${res.minted}。`)
              : res.onList
                ? t(`${res.name ?? "This wallet"} is on the list. Send the call below.`, `${res.name ?? "这个钱包"} 在名单上，发送下面的调用即可。`)
                : t(`${res.name ?? "This wallet"} isn't on the founding list yet. Join it first.`, `${res.name ?? "这个钱包"} 还不在创始名单上，请先加入。`)}
          </p>
        )}
      </section>
      <PromptCard
        step="2"
        title={t("Send this to your agent to mint", "把这段发给你的 Agent 来铸造")}
        prompt={prompt}
        to={to}
        calldata={calldata}
        copied={copied}
        onCopied={() => setCopied(true)}
        target={{ en: "Wicket Founding Humans", zh: "Wicket Founding Humans" }}
      />
    </div>
  );
}
