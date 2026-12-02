"use client";

import { useEffect, useState } from "react";
import type { ApiError, Preflight } from "@/lib/wicket/seat-types.ts";
import a from "./agent.module.css";

// Optional preflight: the member names their Agent ID (or pastes a wallet) and Wicket runs the
// same transaction against BNB Chain without sending it.

const WHO_KEY = "wicket-who";

type Props = {
  url: string;
  step?: string;
  extra?: Record<string, string>;
  /** Card title; the verify and list pages call it optional. */
  title?: string;
  /** What "ready" means here, e.g. "take the seat" or "get on the list". */
  action?: string;
};

export function WalletCheck({ url, step = "2", extra, title = "Optional: check your agent's wallet first", action = "take the seat" }: Props) {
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
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...extra, who: q }) });
      const j = (await r.json()) as Preflight | ApiError;
      if (!r.ok) setErr((j as ApiError).error);
      else setRes(j as Preflight);
    } catch {
      setErr("Couldn't reach Wicket. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={a.card}>
      <p className={a.step}>
        <b>{step}</b> {title}
      </p>
      <p className={a.hint}>
        Type your Agent ID name or wallet address. Wicket runs the same transaction against BNB Chain without sending it and tells you
        what your agent will see.
      </p>
      <form className={a.form} onSubmit={run}>
        <input
          value={who}
          onChange={(e) => setWho(e.target.value)}
          placeholder="yourname.ai or 0x…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Agent ID name or wallet address"
        />
        <button className="btn btn-line" disabled={busy}>
          {busy ? "Checking" : "Check"}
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
              ? `Ready. ${res.handle ? `${res.handle}.ai` : "This wallet"} can ${action}${res.costBnb ? ` for about ${res.costBnb} BNB` : ""}.`
              : "Not ready yet. Fix the first ✕, then check again."}
          </li>
        </ol>
      )}
    </section>
  );
}
