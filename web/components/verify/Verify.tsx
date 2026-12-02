"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiError, Platform, SeatView } from "@/lib/wicket/seat-types.ts";
import { short } from "@/lib/site.ts";
import { Odometer } from "@/components/Odometer.tsx";
import { PromptCard } from "@/components/agent/PromptCard.tsx";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import a from "@/components/agent/agent.module.css";
import s from "./Verify.module.css";

// The live verify page. The member's I hovers over an empty seat while they send one instruction
// to their agent; the page watches BNB Chain and, the moment the seat lands, the I drops into the
// slot and Wicket lets them in (unmuted, approved, or given the Discord role). No tap needed.

export type LinkState = "ok" | "bad" | "expired" | "unavailable";

type TgWebApp = {
  ready(): void;
  expand(): void;
  close(): void;
  setHeaderColor?(c: string): void;
  setBackgroundColor?(c: string): void;
  disableVerticalSwipes?(): void;
  isVersionAtLeast?(v: string): boolean;
  openTelegramLink?(url: string): void;
  HapticFeedback?: { notificationOccurred(t: "success" | "error" | "warning"): void; impactOccurred(s: "light" | "medium" | "heavy"): void };
};
declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

const DEAD: Record<Exclude<LinkState, "ok">, [string, string]> = {
  bad: ["This link isn't valid.", "Tap Verify with Agent ID in your group or server for a fresh one."],
  expired: ["This link has expired.", "Verify links last seven days. Tap Verify with Agent ID in your group or server for a fresh one."],
  unavailable: ["Wicket is offline here.", "This server can't read verify links right now. Try again in a minute."],
};
const LET_IN: Record<string, string> = {
  unmuted: "Unmuted",
  approved: "Join request approved",
  role: "Wicket Verified role given",
  already: "Already in",
};

export function Verify({ token, initial, platform }: { token: string; initial: LinkState; platform?: Platform }) {
  const [view, setView] = useState<SeatView | null>(null);
  const [dead, setDead] = useState<[string, string] | null>(initial === "ok" ? null : DEAD[initial]);
  const [hiccup, setHiccup] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tg, setTg] = useState<TgWebApp | null>(null);
  const [bars, setBars] = useState<number[]>([]);
  const [ring, setRing] = useState(0);
  const lastHead = useRef(0);
  const wasSeated = useRef<boolean | null>(null);

  // Inside Telegram (opened from the DM's Mini App button): load Telegram's bridge, go full height,
  // match colours, and hide the site nav.
  useEffect(() => {
    if (!/tgWebApp/.test(location.hash + location.search)) return;
    document.documentElement.dataset.embed = "tg";
    const sc = document.createElement("script");
    sc.src = "https://telegram.org/js/telegram-web-app.js";
    sc.async = true;
    sc.onload = () => {
      const w = window.Telegram?.WebApp;
      if (!w) return;
      try {
        w.ready();
        w.expand();
        w.setHeaderColor?.("#000000");
        w.setBackgroundColor?.("#000000");
        if (w.isVersionAtLeast?.("7.7")) w.disableVerticalSwipes?.();
      } catch {}
      setTg(w);
    };
    document.head.appendChild(sc);
  }, []);

  // Watch the seat. Every 3 s while the page is visible, at once when the member comes back from
  // their agent, and never again once they're in.
  useEffect(() => {
    if (dead) return;
    let alive = true;
    let timer: number | undefined;
    const pull = async () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "hidden") {
        timer = window.setTimeout(pull, 5000);
        return;
      }
      let delay = 3000;
      try {
        const r = await fetch(`/api/v/${token}`, { cache: "no-store" });
        const j = (await r.json()) as SeatView | ApiError;
        if (!alive) return;
        if (!r.ok) {
          const e = j as ApiError;
          if (e.code === "expired" || e.code === "bad-link") {
            setDead([e.error, ""]);
            return;
          }
          setHiccup(e.error);
          delay = 6000;
        } else {
          const v = j as SeatView;
          setHiccup(null);
          setView(v);
          if (v.state === "seated" && v.admit?.ok) return; // in: nothing left to watch
          if (v.state === "seated") delay = 5000; // seated, waiting for them to join
        }
      } catch {
        if (alive) setHiccup("BNB Chain is slow to answer. Retrying.");
        delay = 6000;
      }
      if (alive) timer = window.setTimeout(pull, delay);
    };
    pull();
    const onVis = () => {
      if (document.visibilityState === "visible") pull();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [token, dead]);

  // The chain's heartbeat: one bar per block since the last read.
  useEffect(() => {
    if (!view) return;
    const h = view.head;
    const from = lastHead.current ? Math.max(lastHead.current + 1, h - 11) : h - 39;
    lastHead.current = Math.max(lastHead.current, h);
    if (from > h) return;
    setBars((b) => [...b, ...Array.from({ length: h - from + 1 }, (_, n) => from + n)].slice(-40));
  }, [view]);

  // The landing: a buzz in Telegram, and a shockwave around the slot.
  const seated = view?.state === "seated";
  useEffect(() => {
    if (wasSeated.current === false && seated) {
      tg?.HapticFeedback?.notificationOccurred("success");
      setRing((n) => n + 1);
    }
    if (view) wasSeated.current = seated;
  }, [seated, view, tg]);


  const where = platform === "discord" ? "Discord" : "Telegram";
  const place = view?.place ?? (platform === "discord" ? "this server" : "the group");
  const admit = view?.admit;
  const inNow = seated && admit?.ok;

  let head: string;
  let sub: string;
  if (dead) [head, sub] = dead;
  else if (!view) [head, sub] = ["Reading BNB Chain.", "Looking for your seat."];
  else if (seated && admit?.ok) [head, sub] = ["You're in.", `${place} let you in. Your seat is on BNB Chain and only you can move it.`];
  else if (seated && admit && !admit.ok) [head, sub] = ["Seated.", admit.message];
  else if (seated) [head, sub] = ["Seated.", "Letting you in."];
  else if (view.state === "stale")
    [head, sub] = [
      "Your seat needs a new Agent ID.",
      "The wallet that held it no longer has one. Send the instruction from the wallet that has your Agent ID now; it takes the seat over.",
    ];
  else if (copied) [head, sub] = ["Waiting for your agent.", "Paste it, preview it, confirm it. Keep this page open; it lets you in the moment the seat lands."];
  else [head, sub] = ["Your seat is waiting.", `One instruction to your agent and you're in ${place}. This page watches BNB Chain and lets you in by itself.`];

  const iState = dead ? "muted" : seated ? "in" : copied || !view ? "agent" : "muted";

  return (
    <main className={s.page} data-seated={seated || undefined} data-dead={dead ? true : undefined}>
      <div className={s.top}>
        <span className={s.chip}>
          <i data-p={platform ?? "none"} /> {where} · {place}
        </span>
        {view && (
          <span className={s.block}>
            Block <Odometer value={view.head} />
          </span>
        )}
      </div>

      <section className={s.stage}>
        <div className={s.slotBox}>
          <span className={`islot ${s.slot}`} data-i="verify" data-i-state={iState} data-i-lift={seated ? undefined : "1"} />
          {ring > 0 && <i key={ring} className={s.ring} />}
        </div>
        <h1 className={s.title} key={head}>
          <span>{head}</span>
        </h1>
        <p className={s.sub} key={sub}>
          {sub}
        </p>
        {!dead && (
          <div className={s.pulse} aria-hidden>
            {bars.map((b) => (
              <i key={b} style={{ height: `${30 + ((b * 7919) % 97) % 70}%` }} />
            ))}
          </div>
        )}
        {hiccup && <p className={s.hiccup}>{hiccup}</p>}
      </section>

      {view && !seated && (
        <PromptCard
          step="1"
          title="Send this to your agent"
          prompt={view.prompt}
          to={view.to}
          calldata={view.calldata}
          copied={copied}
          onCopied={() => {
            setCopied(true);
            tg?.HapticFeedback?.impactOccurred("light");
          }}
        />
      )}
      {view && !seated && <WalletCheck url={`/api/v/${token}/check`} />}
      {view && seated && <Ledger view={view} />}

      {view && seated && view.placeUrl && (
        <div className={s.cta}>
          {tg ? (
            <button
              className="btn btn-yellow"
              onClick={() => {
                if (view.placeUrl) tg.openTelegramLink?.(view.placeUrl);
                tg.close();
              }}
            >
              Back to {place} <span className="arr">↗</span>
            </button>
          ) : (
            <a className="btn btn-yellow" href={view.placeUrl} target="_blank" rel="noreferrer">
              Open {place} <span className="arr">↗</span>
            </a>
          )}
        </div>
      )}

      <footer className={s.foot}>
        <p>Wicket never connects to your wallet. This page only reads BNB Chain; your own agent does the sending.</p>
        {view && !inNow && <p>This link is yours. It expires {new Date(view.exp * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.</p>}
        <p>
          <a href="/">Wicket</a> · <a href="/docs#members">Help</a> · <a href="/#agent-id">No Agent ID yet?</a>
        </p>
      </footer>
    </main>
  );
}

function Ledger({ view }: { view: SeatView }) {
  const adm = view.admit;
  return (
    <section className={`${a.card} ${s.ledger}`}>
      <p className={a.step}>
        <b>✓</b> Your seat
      </p>
      <dl>
        {view.handle && (
          <div>
            <dt>Agent ID</dt>
            <dd className={s.y}>{view.handle}.ai</dd>
          </div>
        )}
        {view.holder && (
          <div>
            <dt>Agentic Wallet</dt>
            <dd>
              <a href={`https://bscscan.com/address/${view.holder}`} target="_blank" rel="noreferrer">
                {short(view.holder)} ↗
              </a>
            </dd>
          </div>
        )}
        {view.block && (
          <div>
            <dt>Seated in block</dt>
            <dd>
              {view.tx ? (
                <a href={`https://bscscan.com/tx/${view.tx}`} target="_blank" rel="noreferrer">
                  {view.block.toLocaleString("en-US")} ↗
                </a>
              ) : (
                view.block.toLocaleString("en-US")
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>Room</dt>
          <dd>{short(view.room)}</dd>
        </div>
        <div>
          <dt>Let in</dt>
          <dd className={adm?.ok ? s.ok : s.warn}>{adm ? (adm.ok ? LET_IN[adm.how] : "Not yet") : "Working on it"}</dd>
        </div>
      </dl>
      <p className={a.hint}>
        Only you see this. The group only sees that you&apos;re verified; the chain only stores two scrambled tags. To move this seat to
        another account, ask your agent to call <code>leave</code> on the Wicket contract for this room.
      </p>
    </section>
  );
}
