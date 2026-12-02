"use client";

import { useState } from "react";
import type { ListError, ListMeta } from "@/lib/wicket/list-types.ts";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import s from "./CreateList.module.css";

// Make a list: a title, an optional closing time, and how many winners to draw at close. The
// result is a link; everything about the list lives in it, and its entries live on BNB Chain.

const CLOSE = [
  { k: "never", label: "Never" },
  { k: "1d", label: "24 hours", sec: 86400 },
  { k: "3d", label: "3 days", sec: 3 * 86400 },
  { k: "7d", label: "7 days", sec: 7 * 86400 },
  { k: "pick", label: "Pick a time" },
] as const;
type CloseKey = (typeof CLOSE)[number]["k"];

export function CreateList() {
  const [title, setTitle] = useState("");
  const [close, setClose] = useState<CloseKey>("3d");
  const [at, setAt] = useState("");
  const [winners, setWinners] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<{ meta: ListMeta; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const draws = close !== "never";
  const w = draws ? winners : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    let closes = 0;
    if (close === "pick") {
      const t = Date.parse(at);
      if (!at || Number.isNaN(t)) return setErr("Pick a closing date and time.");
      closes = Math.floor(t / 1000);
    } else if (close !== "never") {
      closes = Math.floor(Date.now() / 1000) + (CLOSE.find((c) => c.k === close) as { sec: number }).sec;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/lists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: title.trim(), closes, winners: w }),
      });
      const j = (await r.json()) as { meta: ListMeta; url: string } | ListError;
      if (!r.ok) setErr((j as ListError).error);
      else setMade(j as { meta: ListMeta; url: string });
    } catch {
      setErr("Couldn't reach Wicket. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    const text = `"${made.meta.title}" · one entry per human, verified with Binance Agent ID. Enter with your agent:`;
    return (
      <div className={s.card} data-made>
        <p className={s.kick}>
          <i /> Your list is live
        </p>
        <h3 className={s.madeTitle}>{made.meta.title}</h3>
        <div className={s.link}>
          <code>{made.url}</code>
          <button
            onClick={async () => {
              if (await writeClipboard(made.url)) {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className={s.share}>
          <a className="btn btn-yellow" href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(made.url)}`} target="_blank" rel="noreferrer">
            Post on X <span className="arr">↗</span>
          </a>
          <a className="btn btn-line" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${made.url}`)}`} target="_blank" rel="noreferrer">
            WhatsApp <span className="arr">↗</span>
          </a>
          <a className="btn btn-line" href={`https://t.me/share/url?url=${encodeURIComponent(made.url)}&text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            Telegram <span className="arr">↗</span>
          </a>
        </div>
        <p className={s.note}>
          Nothing was stored anywhere: the link is the list. Keep it; entries live on BNB Chain under room{" "}
          <code>{made.meta.room.slice(0, 10)}…</code>
        </p>
        <div className={s.after}>
          <a href={`/l/${made.meta.id}`} className="btn btn-line">
            Open the list <span className="arr">→</span>
          </a>
          <button className={s.again} onClick={() => setMade(null)}>
            Make another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className={s.card} onSubmit={submit}>
      <p className={s.kick}>
        <i /> New list
      </p>
      <label className={s.field}>
        <span>
          Title <em>{title.length}/60</em>
        </span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 60))}
          placeholder="Friday $50 giveaway"
          required
          maxLength={60}
          autoComplete="off"
        />
      </label>

      <fieldset className={s.field}>
        <legend>Closes</legend>
        <div className={s.seg}>
          {CLOSE.map((c) => (
            <button type="button" key={c.k} data-on={close === c.k || undefined} onClick={() => setClose(c.k)}>
              {c.label}
            </button>
          ))}
        </div>
        {close === "pick" && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className={s.when} aria-label="Closing time" />}
      </fieldset>

      <fieldset className={s.field} disabled={!draws}>
        <legend>Winners to draw at close</legend>
        <div className={s.stepper}>
          <button type="button" onClick={() => setWinners((n) => Math.max(0, n - 1))} aria-label="Fewer winners">
            −
          </button>
          <b>{w}</b>
          <button type="button" onClick={() => setWinners((n) => Math.min(20, n + 1))} aria-label="More winners">
            +
          </button>
          <span>{!draws ? "Draws need a closing time." : w === 0 ? "Just a list, no draw." : "Drawn from a block hash after closing. Nobody can rig it."}</span>
        </div>
      </fieldset>

      {err && <p className={s.err}>{err}</p>}
      <button className={`btn btn-yellow ${s.go}`} disabled={busy || !title.trim()}>
        {busy ? "Making your list" : "Make the list"} <span className="arr">→</span>
      </button>
      <p className={s.note}>Free. No sign-up, no wallet. Each person who enters pays about one cent of BNB gas from their own agent.</p>
    </form>
  );
}
