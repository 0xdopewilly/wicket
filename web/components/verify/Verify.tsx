"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiError, Platform, SeatView } from "@/lib/wicket/seat-types.ts";
import { short } from "@/lib/site.ts";
import { Odometer } from "@/components/Odometer.tsx";
import { PromptCard } from "@/components/agent/PromptCard.tsx";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import { useLang } from "@/lib/i18n.tsx";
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

type Dead = Exclude<LinkState, "ok"> | { error: string };
// The bot's buttons stay in English ("Verify with Agent ID"), so the Chinese text quotes them as they appear.
const DEAD: Record<Exclude<LinkState, "ok">, { en: [string, string]; zh: [string, string] }> = {
  bad: {
    en: ["This link isn't valid.", "Tap Verify with Agent ID in your group or server for a fresh one."],
    zh: ["此链接无效。", "请在你的群组或服务器里点击 Verify with Agent ID，获取新链接。"],
  },
  expired: {
    en: ["This link has expired.", "Verify links last seven days. Tap Verify with Agent ID in your group or server for a fresh one."],
    zh: ["此链接已过期。", "验证链接有效期为七天。请在你的群组或服务器里点击 Verify with Agent ID，获取新链接。"],
  },
  unavailable: {
    en: ["Wicket is offline here.", "This server can't read verify links right now. Try again in a minute."],
    zh: ["Wicket 暂时离线。", "服务器现在无法读取验证链接，请一分钟后再试。"],
  },
};
const LET_IN: Record<string, { en: string; zh: string }> = {
  unmuted: { en: "Unmuted", zh: "已解除禁言" },
  approved: { en: "Join request approved", zh: "入群申请已通过" },
  role: { en: "Wicket Verified role given", zh: "已授予 Wicket Verified 身份组" },
  already: { en: "Already in", zh: "已在群内" },
};

export function Verify({ token, initial, platform }: { token: string; initial: LinkState; platform?: Platform }) {
  const [view, setView] = useState<SeatView | null>(null);
  const [dead, setDead] = useState<Dead | null>(initial === "ok" ? null : initial);
  const [hiccup, setHiccup] = useState<"slow" | { error: string } | null>(null);
  const { t, zh } = useLang();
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
            setDead(e.code === "expired" ? "expired" : "bad");
            return;
          }
          setHiccup({ error: e.error });
          delay = 6000;
        } else {
          const v = j as SeatView;
          setHiccup(null);
          setView(v);
          if (v.state === "seated" && v.admit?.ok) return; // in: nothing left to watch
          if (v.state === "seated") delay = 5000; // seated, waiting for them to join
        }
      } catch {
        if (alive) setHiccup("slow");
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
  // "the group" / "this server" only when the name can't be read; a real name is never translated
  const named = view?.place && view.place !== "the group" && view.place !== "this server" ? view.place : null;
  const place = named ?? (platform === "discord" ? t("this server", "该服务器") : t("the group", "该群组"));
  const admit = view?.admit;
  const inNow = seated && admit?.ok;

  let head: string;
  let sub: string;
  if (dead) [head, sub] = typeof dead === "string" ? DEAD[dead][zh ? "zh" : "en"] : [dead.error, ""];
  else if (!view) [head, sub] = [t("Reading BNB Chain.", "正在读取 BNB Chain。"), t("Looking for your seat.", "正在查找你的席位。")];
  else if (seated && admit?.ok)
    [head, sub] = [
      t("You're in.", "你已入群。"),
      t(`${place} let you in. Your seat is on BNB Chain and only you can move it.`, `${place}已放行。你的席位记录在 BNB Chain 上，只有你能转移它。`),
    ];
  else if (seated && admit && !admit.ok) [head, sub] = [t("Seated.", "已入座。"), admit.message];
  else if (seated) [head, sub] = [t("Seated.", "已入座。"), t("Letting you in.", "正在为你放行。")];
  else if (view.state === "stale")
    [head, sub] = [
      t("Your seat needs a new Agent ID.", "你的席位需要新的 Agent ID。"),
      t(
        "The wallet that held it no longer has one. Send the instruction from the wallet that has your Agent ID now; it takes the seat over.",
        "原先持有席位的钱包已经没有 Agent ID。请从现在持有你 Agent ID 的钱包发送指令，它会接管这个席位。",
      ),
    ];
  else if (copied)
    [head, sub] = [
      t("Waiting for your agent.", "等待你的 Agent。"),
      t(
        "Paste it, preview it, confirm it. Keep this page open; it lets you in the moment the seat lands.",
        "粘贴、预览、确认。请保持此页面打开，席位一上链就会立即放行。",
      ),
    ];
  else
    [head, sub] = [
      t("Your seat is waiting.", "你的席位已准备好。"),
      t(
        `One instruction to your agent and you're in ${place}. This page watches BNB Chain and lets you in by itself.`,
        `给你的 Agent 发一条指令，就能进入${place}。此页面会监听 BNB Chain，并自动为你放行。`,
      ),
    ];

  const iState = dead ? "muted" : seated ? "in" : copied || !view ? "agent" : "muted";

  return (
    <main className={s.page} data-seated={seated || undefined} data-dead={dead ? true : undefined}>
      <div className={s.top}>
        <span className={s.chip}>
          <i data-p={platform ?? "none"} /> {where} · {place}
        </span>
        {view && (
          <span className={s.block}>
            {t("Block", "区块")} <Odometer value={view.head} />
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
        {hiccup && (
          <p className={s.hiccup}>
            {hiccup === "slow" ? t("BNB Chain is slow to answer. Retrying.", "BNB Chain 响应较慢，正在重试。") : hiccup.error}
          </p>
        )}
      </section>

      {view && !seated && (
        <PromptCard
          step="1"
          title={t("Send this to your agent", "把这段发给你的 Agent")}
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
              {t(`Back to ${place}`, `返回${place}`)} <span className="arr">↗</span>
            </button>
          ) : (
            <a className="btn btn-yellow" href={view.placeUrl} target="_blank" rel="noreferrer">
              {t(`Open ${place}`, `打开${place}`)} <span className="arr">↗</span>
            </a>
          )}
        </div>
      )}

      <footer className={s.foot}>
        <p>
          {t(
            "Wicket never connects to your wallet. This page only reads BNB Chain; your own agent does the sending.",
            "Wicket 从不连接你的钱包。此页面只读取 BNB Chain，发送交易的是你自己的 Agent。",
          )}
        </p>
        {view && !inNow && (
          <p>
            {t(
              `This link is yours. It expires ${new Date(view.exp * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.`,
              `此链接仅属于你，将于 ${new Date(view.exp * 1000).toLocaleDateString("zh-CN", { month: "long", day: "numeric" })}过期。`,
            )}
          </p>
        )}
        <p>
          <a href="/">Wicket</a> · <a href="/docs#members">{t("Help", "帮助")}</a> · <a href="/start">{t("No Agent ID yet?", "还没有 Agent ID？")}</a>
        </p>
      </footer>
    </main>
  );
}

function Ledger({ view }: { view: SeatView }) {
  const adm = view.admit;
  const { t, zh } = useLang();
  return (
    <section className={`${a.card} ${s.ledger}`}>
      <p className={a.step}>
        <b>✓</b> {t("Your seat", "你的席位")}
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
            <dt>{t("Seated in block", "入座区块")}</dt>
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
          <dt>{t("Room", "房间")}</dt>
          <dd>{short(view.room)}</dd>
        </div>
        <div>
          <dt>{t("Let in", "放行")}</dt>
          <dd className={adm?.ok ? s.ok : s.warn}>
            {adm ? (adm.ok ? LET_IN[adm.how][zh ? "zh" : "en"] : t("Not yet", "尚未")) : t("Working on it", "处理中")}
          </dd>
        </div>
      </dl>
      <p className={a.hint}>
        {t(
          <>
            Only you see this. The group only sees that you&apos;re verified; the chain only stores two scrambled tags. To move this seat to
            another account, ask your agent to call <code>leave</code> on the Wicket contract for this room.
          </>,
          <>
            只有你能看到这些。群里只知道你已验证，链上也只存两个加密标签。如需把这个席位转到另一个账号，请让你的 Agent 对该房间调用 Wicket 合约的{" "}
            <code>leave</code>。
          </>,
        )}
      </p>
    </section>
  );
}
