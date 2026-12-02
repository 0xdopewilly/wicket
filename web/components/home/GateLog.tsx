"use client";

import { useEffect, useState } from "react";
import type { GateEvent } from "@/app/log.json/route.ts";
import { SITE, short } from "@/lib/site.ts";
import s from "./GateLog.module.css";
import h from "./Section.module.css";

// A departures board for the gate: every seat taken or given up on BNB Chain, newest first,
// each re-checked against the contract. Characters flip in like a split-flap display.

type Log = { head: number; humans: number; seats: number; events: GateEvent[] };

const KIND: Record<GateEvent["kind"], string> = { enter: "Seated", leave: "Left", takeover: "Taken over" };
const NOW: Record<NonNullable<GateEvent["now"]>, string> = { seated: "Valid", moved: "Moved", "lost-id": "Re-locked" };

export function GateLog() {
  const [log, setLog] = useState<Log | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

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
            <span>The gate, live.</span>
          </h2>
          <p className="lede" data-up>
            Every seat is a transaction on BNB Chain. This board reads them from the contract and asks it, right now,
            whether each seat still stands. <b>Nothing here is a mock-up.</b>
          </p>
        </div>

        <div className={s.board} data-up>
          <div className={s.top}>
            <span className={s.live}>
              <i /> Live · BNB Chain
            </span>
            <span className={s.stats}>
              <span>
                Seats <b>{log ? log.seats : "··"}</b>
              </span>
              <span>
                Humans <b>{log ? log.humans : "··"}</b>
              </span>
              <span className={s.hideSm}>
                Block <b>{log ? log.head.toLocaleString("en-US") : "···"}</b>
              </span>
            </span>
          </div>
          <div className={`${s.row} ${s.headRow}`} aria-hidden>
            <span>When</span>
            <span>Event</span>
            <span className={s.hideSm}>Room</span>
            <span>Agent wallet</span>
            <span>Now</span>
            <span className={s.hideSm}>Tx</span>
          </div>
          <ol className={s.rows}>
            {rows.map((e, n) => (
              <li key={`${e.tx}-${e.kind}`} className={s.row} data-kind={e.kind} style={{ ["--r" as string]: n }}>
                <Flap text={ago(now, e.time)} />
                <Flap text={KIND[e.kind]} className={s.kind} />
                <Flap text={short(e.room)} className={s.hideSm} />
                <a href={`https://bscscan.com/address/${e.holder}`} target="_blank" rel="noreferrer" className={s.link}>
                  <Flap text={short(e.holder)} />
                </a>
                <span className={s.now} data-now={e.now ?? "none"}>
                  <Flap text={e.now ? NOW[e.now] : "—"} />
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
                    {failed && !log ? "BNB Chain is slow to answer. Retrying" : log ? "Waiting for the next seat" : "Reading BNB Chain"}
                    <i className={s.caret} />
                  </span>
                ) : (
                  <span className={s.dots}>· · · · · · · · · · · ·</span>
                )}
              </li>
            ))}
          </ol>
          <div className={s.foot}>
            <span>Rooms and seats are scrambled tags. Nobody can tell which community a room is from the chain.</span>
            <a href={SITE.bscscan.replace("#code", "#events")} target="_blank" rel="noreferrer">
              All events on BscScan ↗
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

function ago(now: number, t: number) {
  if (!t) return "—";
  const d = Math.max(0, now - t);
  if (d < 60) return `${d}s ago`;
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}
