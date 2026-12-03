"use client";

import { useEffect, useState } from "react";
import type { GateEvent } from "@/app/log.json/route.ts";
import { SITE, short } from "@/lib/site.ts";
import { useLang } from "@/lib/i18n.tsx";
import s from "./GateLog.module.css";
import h from "./Section.module.css";

// A departures board for the gate: every seat taken or given up on BNB Chain, newest first,
// each re-checked against the contract. Characters flip in like a split-flap display.

type Log = { head: number; humans: number; seats: number; events: GateEvent[] };

const KIND: Record<GateEvent["kind"], [string, string]> = {
  enter: ["Seated", "入座"],
  leave: ["Left", "离座"],
  takeover: ["Taken over", "接管"],
};
const NOW: Record<NonNullable<GateEvent["now"]>, [string, string]> = {
  seated: ["Valid", "有效"],
  moved: ["Moved", "已转走"],
  "lost-id": ["Re-locked", "已重新锁定"],
};

export function GateLog() {
  const [log, setLog] = useState<Log | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const { t, zh } = useLang();

  useEffect(() => {
    let alive = true;
    const pull = async () => {
      try {
        const r = await fetch("/log.json");
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json()) as Log;
        if (alive) {
          setLog(j);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    pull();
    const a = setInterval(pull, 20_000);
    const b = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 10_000);
    return () => {
      alive = false;
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  const rows = log?.events ?? [];
  const empty = Math.max(0, 5 - rows.length);

  return (
    <section id="live" className={h.section}>
      <div className="wrap">
        <div className={h.head}>
          <h2 className="kicker" data-up>
            <span className="islot" data-i="live" data-i-state="seat" />
            <span>{t("The gate, live.", "门禁实况。")}</span>
          </h2>
          <p className="lede" data-up>
            {t(
              <>
                Every seat is a transaction on BNB Chain. This board reads them from the contract and asks it, right now,
                whether each seat still stands. <b>Nothing here is a mock-up.</b>
              </>,
              <>
                每个席位都是 BNB Chain 上的一笔交易。这块看板直接从合约读取，并实时向合约确认每个席位是否仍然有效。<b>这里没有一条是演示数据。</b>
              </>,
            )}
          </p>
        </div>

        <div className={s.board} data-up>
          <div className={s.top}>
            <span className={s.live}>
              <i /> {t("Live", "实时")} · BNB Chain
            </span>
            <span className={s.stats}>
              <span>
                {t("Seats", "席位")} <b>{log ? log.seats : "··"}</b>
              </span>
              <span>
                {t("Humans", "真人")} <b>{log ? log.humans : "··"}</b>
              </span>
              <span className={s.hideSm}>
                {t("Block", "区块")} <b>{log ? log.head.toLocaleString("en-US") : "···"}</b>
              </span>
            </span>
          </div>
          <div className={`${s.row} ${s.headRow}`} aria-hidden>
            <span>{t("When", "时间")}</span>
            <span>{t("Event", "事件")}</span>
            <span className={s.hideSm}>{t("Room", "房间")}</span>
            <span>{t("Agent wallet", "Agent 钱包")}</span>
            <span>{t("Now", "当前")}</span>
            <span className={s.hideSm}>{t("Tx", "交易")}</span>
          </div>
          <ol className={s.rows}>
            {rows.map((e, n) => (
              <li key={`${e.tx}-${e.kind}`} className={s.row} data-kind={e.kind} style={{ ["--r" as string]: n }}>
                <Flap text={ago(now, e.time, zh)} />
                <Flap text={t(...KIND[e.kind])} className={s.kind} />
                <Flap text={short(e.room)} className={s.hideSm} />
                <a href={`https://bscscan.com/address/${e.holder}`} target="_blank" rel="noreferrer" className={s.link}>
                  <Flap text={short(e.holder)} />
                </a>
                <span className={s.now} data-now={e.now ?? "none"}>
                  <Flap text={e.now ? t(...NOW[e.now]) : "··"} />
                </span>
                <a href={`https://bscscan.com/tx/${e.tx}`} target="_blank" rel="noreferrer" className={`${s.link} ${s.hideSm}`}>
                  <Flap text={`${e.tx.slice(0, 6)} ↗`} />
                </a>
              </li>
            ))}
            {Array.from({ length: empty }, (_, n) => (
              <li key={`e${n}`} className={`${s.row} ${s.blank}`} aria-hidden>
                {n === 0 ? (
                  <span className={s.wait}>
                    {failed && !log
                      ? t("BNB Chain is slow to answer. Retrying", "BNB Chain 响应较慢，正在重试")
                      : log
                        ? t("Waiting for the next seat", "等待下一个入座")
                        : t("Reading BNB Chain", "正在读取 BNB Chain")}
                    <i className={s.caret} />
                  </span>
                ) : (
                  <span className={s.dots}>· · · · · · · · · · · ·</span>
                )}
              </li>
            ))}
          </ol>
          <div className={s.foot}>
            <span>
              {t(
                "Rooms and seats are scrambled tags. Nobody can tell which community a room is from the chain.",
                "房间和席位都是加密标签。单看链上数据，没人能看出某个房间属于哪个社区。",
              )}
            </span>
            <a href={SITE.bscscan.replace("#code", "#events")} target="_blank" rel="noreferrer">
              {t("All events on BscScan", "在 BscScan 查看全部事件")} ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Flap({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`${s.flap} ${className ?? ""}`} aria-label={text}>
      {text.split("").map((c, i) => (
        <span key={`${i}${c}`} aria-hidden style={{ ["--i" as string]: i }}>
          {c === " " ? " " : c}
        </span>
      ))}
    </span>
  );
}

function ago(now: number, t: number, zh: boolean) {
  if (!t) return "··";
  const d = Math.max(0, now - t);
  if (d < 60) return zh ? `${d} 秒前` : `${d}s ago`;
  if (d < 3600) return zh ? `${Math.floor(d / 60)} 分钟前` : `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return zh ? `${Math.floor(d / 3600)} 小时前` : `${Math.floor(d / 3600)}h ago`;
  return zh ? `${Math.floor(d / 86400)} 天前` : `${Math.floor(d / 86400)}d ago`;
}
