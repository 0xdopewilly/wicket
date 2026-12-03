"use client";

import { useState } from "react";
import type { ListError, ListMeta } from "@/lib/wicket/list-types.ts";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import { useLang } from "@/lib/i18n.tsx";
import { listErrorZh } from "./listErrors.ts";
import s from "./CreateList.module.css";

// Make a list: a title, an optional closing time, and how many winners to draw at close. The
// result is a link; everything about the list lives in it, and its entries live on BNB Chain.

const CLOSE = [
  { k: "never", label: "Never", zh: "不截止" },
  { k: "1d", label: "24 hours", zh: "24 小时", sec: 86400 },
  { k: "3d", label: "3 days", zh: "3 天", sec: 3 * 86400 },
  { k: "7d", label: "7 days", zh: "7 天", sec: 7 * 86400 },
  { k: "pick", label: "Pick a time", zh: "自选时间" },
] as const;
type CloseKey = (typeof CLOSE)[number]["k"];

export function CreateList() {
  const { t, zh } = useLang();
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
      const when = Date.parse(at);
      if (!at || Number.isNaN(when)) return setErr(t("Pick a closing date and time.", "请选择截止日期和时间。"));
      closes = Math.floor(when / 1000);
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
      if (!r.ok) setErr(zh ? listErrorZh(j as ListError) : (j as ListError).error);
      else setMade(j as { meta: ListMeta; url: string });
    } catch {
      setErr(t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    const text = t(
      `"${made.meta.title}" · one entry per human, verified with Binance Agent ID. Enter with your agent:`,
      `“${made.meta.title}” · 每人限报一次，由 Binance Agent ID 验证。用你的 Agent 报名：`,
    );
    return (
      <div className={s.card} data-made>
        <p className={s.kick}>
          <i /> {t("Your list is live", "你的名单已上线")}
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
            {copied ? t("Copied", "已复制") : t("Copy", "复制")}
          </button>
        </div>
        <div className={s.share}>
          <a className="btn btn-yellow" href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(made.url)}`} target="_blank" rel="noreferrer">
            {t("Post on X", "发到 X")} <span className="arr">↗</span>
          </a>
          <a className="btn btn-line" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${made.url}`)}`} target="_blank" rel="noreferrer">
            WhatsApp <span className="arr">↗</span>
          </a>
          <a className="btn btn-line" href={`https://t.me/share/url?url=${encodeURIComponent(made.url)}&text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            Telegram <span className="arr">↗</span>
          </a>
        </div>
        <p className={s.note}>
          {t(
            "Nothing was stored anywhere: the link is the list. Keep it; entries live on BNB Chain under room ",
            "没有任何内容存在服务器上：链接本身就是名单，请保存好。报名记录保存在 BNB Chain 上，房间标识为 ",
          )}
          <code>{made.meta.room.slice(0, 10)}…</code>
        </p>
        <div className={s.after}>
          <a href={`/l/${made.meta.id}`} className="btn btn-line">
            {t("Open the list", "打开名单")} <span className="arr">→</span>
          </a>
          <button className={s.again} onClick={() => setMade(null)}>
            {t("Make another", "再创建一份")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className={s.card} onSubmit={submit}>
      <p className={s.kick}>
        <i /> {t("New list", "新建名单")}
      </p>
      <label className={s.field}>
        <span>
          {t("Title", "标题")} <em>{title.length}/60</em>
        </span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 60))}
          placeholder={t("Friday $50 giveaway", "周五 50 美元抽奖")}
          required
          maxLength={60}
          autoComplete="off"
        />
      </label>

      <fieldset className={s.field}>
        <legend>{t("Closes", "截止时间")}</legend>
        <div className={s.seg}>
          {CLOSE.map((c) => (
            <button type="button" key={c.k} data-on={close === c.k || undefined} onClick={() => setClose(c.k)}>
              {zh ? c.zh : c.label}
            </button>
          ))}
        </div>
        {close === "pick" && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className={s.when} aria-label={t("Closing time", "截止时间")} />}
      </fieldset>

      <fieldset className={s.field} disabled={!draws}>
        <legend>{t("Winners to draw at close", "截止时抽出的中奖人数")}</legend>
        <div className={s.stepper}>
          <button type="button" onClick={() => setWinners((n) => Math.max(0, n - 1))} aria-label={t("Fewer winners", "减少中奖人数")}>
            −
          </button>
          <b>{w}</b>
          <button type="button" onClick={() => setWinners((n) => Math.min(20, n + 1))} aria-label={t("More winners", "增加中奖人数")}>
            +
          </button>
          <span>
            {!draws
              ? t("Draws need a closing time.", "开奖需要设置截止时间。")
              : w === 0
                ? t("Just a list, no draw.", "只做名单，不开奖。")
                : t("Drawn from a block hash after closing. Nobody can rig it.", "截止后用区块哈希开奖，没人能操纵。")}
          </span>
        </div>
      </fieldset>

      {err && <p className={s.err}>{err}</p>}
      <button className={`btn btn-yellow ${s.go}`} disabled={busy || !title.trim()}>
        {busy ? t("Making your list", "正在创建名单") : t("Make the list", "创建名单")} <span className="arr">→</span>
      </button>
      <p className={s.note}>
        {t(
          "Free. No sign-up, no wallet. Each person who enters pays about one cent of BNB gas from their own agent.",
          "免费。无需注册，无需连接钱包。每位报名者用自己的 Agent 支付约一美分的 BNB Gas 费。",
        )}
      </p>
    </form>
  );
}
