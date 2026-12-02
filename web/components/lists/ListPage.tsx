"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ListError, ListView, Ticket } from "@/lib/wicket/list-types.ts";
import { SITE, short } from "@/lib/site.ts";
import { Odometer } from "@/components/Odometer.tsx";
import { PromptCard } from "@/components/agent/PromptCard.tsx";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import a from "@/components/agent/agent.module.css";
import s from "./ListPage.module.css";

// A Wicket List: one entry per human, anywhere a link can go. A strip of seats fills as people
// enter; the I waits over the next empty seat and drops in when yours lands. Entries are read
// from BNB Chain and re-checked; a draw at close is seeded by a block hash nobody knows ahead.

const STRIP = 24;
const LABEL = /^[A-Za-z0-9_.]{0,15}$/;

export function ListPage({ id, url }: { id: string; url: string }) {
  const key = `wicket-list:${id}`;
  const [view, setView] = useState<ListView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState("");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [ring, setRing] = useState(0);
  const wasIn = useRef<boolean | null>(null);

  // The member's ticket survives reloads on this device.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setTicket(JSON.parse(raw) as Ticket);
    } catch {}
  }, [key]);

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const pass = ticket?.pass;
  const waiting = copied && view?.mine?.state !== "seated";
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const pull = async () => {
      window.clearTimeout(timer);
      let delay = waiting ? 2500 : 6000;
      if (document.visibilityState !== "hidden") {
        try {
          const r = await fetch(`/api/lists/${id}${pass ? `?pass=${pass}` : ""}`, { cache: "no-store" });
          const j = (await r.json()) as ListView | ListError;
          if (!alive) return;
          if (!r.ok) {
            setErr((j as ListError).error);
            if ((j as ListError).code === "bad-list") return;
            delay = 8000;
          } else {
            setErr(null);
            setView(j as ListView);
          }
        } catch {
          delay = 8000;
        }
      }
      if (alive) timer = window.setTimeout(pull, delay);
    };
    pull();
    const onVis = () => document.visibilityState === "visible" && pull();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [id, pass, waiting]);

  const mine = view?.mine;
  const isIn = mine?.state === "seated";
  useEffect(() => {
    if (wasIn.current === false && isIn) setRing((n) => n + 1);
    if (view) wasIn.current = isIn;
  }, [isIn, view]);

  async function getTicket(e: React.FormEvent) {
    e.preventDefault();
    const l = label.trim().replace(/^@/, "");
    if (!LABEL.test(l)) return setErr("Handles can use letters, numbers, _ and . (15 at most).");
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/lists/${id}/ticket${l ? `?label=${encodeURIComponent(l)}` : ""}`, { cache: "no-store" });
      const j = (await r.json()) as Ticket | ListError;
      if (!r.ok) setErr((j as ListError).error);
      else {
        setTicket(j as Ticket);
        setCopied(false);
        try {
          localStorage.setItem(key, JSON.stringify(j));
        } catch {}
      }
    } catch {
      setErr("Couldn't reach Wicket. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setTicket(null);
    setCopied(false);
    try {
      localStorage.removeItem(key);
    } catch {}
  }

  const meta = view?.meta;
  const closes = meta?.closes ?? 0;
  const closed = view?.closed ?? false;
  const seats = view?.seats ?? 0;
  const entries = view?.entries ?? [];
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase().replace(/^@/, "");
    if (!q) return entries;
    return entries.filter((e) => [e.name, e.label, e.holder].some((v) => v?.toLowerCase().includes(q)));
  }, [entries, filter]);

  // When the viewer is in, the I in the last slot is their own seat, so it isn't drawn twice.
  const own = isIn ? 1 : 0;
  const filled = Math.min(Math.max(0, seats - own), STRIP - 1);
  const iState = isIn ? "in" : waiting ? "agent" : "";

  return (
    <main className={s.page}>
      <div className="wrap">
        <div className={s.top}>
          <span className={s.chip}>
            <i /> Wicket List · one entry per human
          </span>
          <Status closes={closes} closed={closed} now={now} />
        </div>

        <header className={s.head}>
          <h1 className={s.title}>{meta?.title ?? (err ? "List not found" : "Reading BNB Chain")}</h1>
          <div className={s.count}>
            <span className={s.big}>
              <Odometer value={seats} />
            </span>
            <span className={s.countLabel}>
              {seats === 1 ? "human" : "humans"} on this list
              <small>each one a different Binance Agent ID, checked on BNB Chain</small>
            </span>
          </div>
        </header>

        <div className={s.strip} aria-hidden>
          {Array.from({ length: filled }, (_, n) => (
            <i key={n} className={s.taken} style={{ ["--n" as string]: n }} />
          ))}
          <span className={s.next}>
            <span className={`islot ${s.nextSlot}`} data-i="list" data-i-state={iState} data-i-lift={isIn ? undefined : "1"} />
            {ring > 0 && <i key={ring} className={s.ring} />}
          </span>
          {seats >= STRIP && <span className={s.more}>+{(seats - filled - own).toLocaleString("en-US")}</span>}
        </div>

        {err && !meta && <p className={s.err}>{err}</p>}

        <div className={s.grid}>
          <div className={s.main}>
            {meta && isIn && mine && (
              <section className={`${a.card} ${s.mineCard}`}>
                <p className={a.step}>
                  <b>✓</b> You&apos;re on the list
                </p>
                <dl className={s.dl}>
                  {mine.name && <Row k="Agent ID" v={<span className="y">{mine.name}.ai</span>} />}
                  {ticket?.label && <Row k="Handle" v={`@${ticket.label}`} />}
                  {mine.holder && <Row k="Agentic Wallet" v={<Ext href={`https://bscscan.com/address/${mine.holder}`}>{short(mine.holder)}</Ext>} />}
                  {mine.block && mine.tx && <Row k="Entered in block" v={<Ext href={`https://bscscan.com/tx/${mine.tx}`}>{mine.block.toLocaleString("en-US")}</Ext>} />}
                </dl>
                <p className={a.hint}>
                  One entry per Agent ID: this list will refuse a second one from you, whatever account you use.
                  {meta.winners > 0 && !closed ? " You're in the draw." : ""}
                </p>
              </section>
            )}

            {meta && !isIn && !closed && !ticket && (
              <section className={a.card}>
                <p className={a.step}>
                  <b>1</b> Get your ticket
                </p>
                <p className={a.hint}>
                  Add the handle you want shown next to your entry, like your X username. It&apos;s optional, and it&apos;s only a label: your
                  Agent ID is what proves you&apos;re one person. First time?{" "}
                  <a href="/start" className={s.startLink}>
                    Set up your agent
                  </a>{" "}
                  in about five minutes.
                </p>
                <form className={a.form} onSubmit={getTicket}>
                  <input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="@handle (optional)"
                    maxLength={16}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-label="Handle to show on the list"
                  />
                  <button className="btn btn-yellow" disabled={busy}>
                    {busy ? "Making it" : "Get my ticket"}
                  </button>
                </form>
                {err && <p className={a.bad}>{err}</p>}
              </section>
            )}

            {meta && !isIn && !closed && ticket && (
              <>
                {mine?.state === "taken" && (
                  <p className={s.notice}>
                    Another Agent ID used this ticket first. <button onClick={startOver}>Get a new ticket</button>
                  </p>
                )}
                {mine?.state === "stale" && (
                  <p className={s.notice}>
                    The wallet behind this entry no longer has an Agent ID. Send the same call from the wallet that has yours now; it takes
                    the entry over.
                  </p>
                )}
                <PromptCard
                  step="2"
                  title={`Send this to your agent${ticket.label ? ` · @${ticket.label}` : ""}`}
                  prompt={ticket.prompt}
                  to={ticket.to}
                  calldata={ticket.calldata}
                  copied={copied}
                  onCopied={() => setCopied(true)}
                />
                {waiting && (
                  <p className={s.watch}>
                    <i /> Watching BNB Chain for your entry. Keep this page open.
                  </p>
                )}
                <WalletCheck url={`/api/lists/${id}/check`} step="3" extra={ticket ? { pass: ticket.pass } : undefined} action="get on the list" />
                <button className={s.reset} onClick={startOver}>
                  Start over with a different handle
                </button>
              </>
            )}

            {meta && closed && !isIn && (
              <section className={a.card}>
                <p className={a.step}>
                  <b>×</b> This list is closed
                </p>
                <p className={a.hint}>It stopped taking entries on {fmt(closes)}. The entries below are final.</p>
              </section>
            )}

            {view && <Entries view={view} shown={shown} filter={filter} setFilter={setFilter} myPass={pass} id={id} now={now} />}
          </div>

          <aside className={s.side}>
            {meta && meta.winners > 0 && <Draw view={view} now={now} />}
            {meta && <Share url={url} title={meta.title} />}
            {meta && <Builders room={meta.room} />}
            <p className={s.safety}>
              Lists are made by anyone; Wicket doesn&apos;t check who made this one. Entering is one call to the Wicket contract with value 0:
              no tokens, no approvals, nothing to sign anywhere else.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Status({ closes, closed, now }: { closes: number; closed: boolean; now: number }) {
  if (!closes) return <span className={s.status} data-s="open">Open · no closing time</span>;
  if (closed || now >= closes) return <span className={s.status} data-s="closed">Closed {fmt(closes)}</span>;
  return (
    <span className={s.status} data-s="open">
      Closes in <b>{left(closes - now)}</b>
    </span>
  );
}

function Entries({
  view,
  shown,
  filter,
  setFilter,
  myPass,
  id,
  now,
}: {
  view: ListView;
  shown: ListView["entries"];
  filter: string;
  setFilter: (v: string) => void;
  myPass?: string;
  id: string;
  now: number;
}) {
  return (
    <section className={s.board}>
      <div className={s.boardTop}>
        <p>
          Entries <b>{view.total.toLocaleString("en-US")}</b>
        </p>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a name, handle or wallet" aria-label="Filter entries" />
        <a className={s.csv} href={`/api/lists/${id}/csv`} download>
          CSV ↓
        </a>
      </div>
      <ol className={s.rows}>
        {shown.map((e, n) => (
          <li key={e.pass} className={s.row} data-mine={e.pass === myPass || undefined} data-valid={e.valid || undefined} style={{ ["--r" as string]: Math.min(n, 12) }}>
            <span className={s.who}>
              {e.name ? <b>{e.name}.ai</b> : <b className={s.anon}>{short(e.holder)}</b>}
              {e.label && <em>@{e.label}</em>}
            </span>
            <span className={s.when}>{ago(now, e.time)}</span>
            <span className={s.ok}>{e.valid ? "✓" : "lost ID"}</span>
            <a href={`https://bscscan.com/tx/${e.tx}`} target="_blank" rel="noreferrer" className={s.tx} aria-label="Transaction on BscScan">
              ↗
            </a>
          </li>
        ))}
        {shown.length === 0 && <li className={s.empty}>{filter ? "Nobody matches that." : "No entries yet. Be the first human on this list."}</li>}
      </ol>
      {view.total > view.entries.length && <p className={s.more2}>Showing the newest {view.entries.length}. The CSV has all {view.total}.</p>}
    </section>
  );
}

function Draw({ view, now }: { view: ListView | null; now: number }) {
  const d = view?.draw;
  const w = view?.meta.winners ?? 0;
  return (
    <section className={`${s.card} ${s.draw}`}>
      <p className={s.cardKick}>
        Draw · {w} winner{w === 1 ? "" : "s"}
      </p>
      {!d || d.status === "pending" ? (
        <>
          <p className={s.drawBig}>{view ? (view.meta.closes > now ? left(view.meta.closes - now) : "Drawing") : "··"}</p>
          <p className={s.small}>
            Drawn the moment the list closes. The seed is the hash of the first BNB Chain block after closing time, so nobody knows it in
            advance, including whoever made the list.
          </p>
        </>
      ) : (
        <>
          <ol className={s.winners}>
            {d.winners.map((x) => (
              <li key={x.pass}>
                <span className={s.rank}>{x.rank}</span>
                <span>
                  <b>{x.name ? `${x.name}.ai` : short(x.holder)}</b>
                  {x.label && <em> @{x.label}</em>}
                </span>
                <a href={`https://bscscan.com/tx/${x.tx}`} target="_blank" rel="noreferrer">
                  ↗
                </a>
              </li>
            ))}
            {d.winners.length === 0 && <li>Nobody entered before closing.</li>}
          </ol>
          <dl className={s.dl}>
            <Row k="Pool" v={`${d.pool} entries before close`} />
            <Row k="Seed block" v={<Ext href={`https://bscscan.com/block/${d.closeBlock}`}>{d.closeBlock.toLocaleString("en-US")}</Ext>} />
            <Row k="Block hash" v={<code>{short(d.seedHash)}</code>} />
          </dl>
          <details className={s.verify}>
            <summary>Check the draw yourself</summary>
            <pre>{`seed = keccak256(blockHash ‖ room)
pool = entries before block ${d.closeBlock},
       in (block, log index) order
for i in 0..${w - 1}:
  k = keccak256(seed ‖ uint256(i)) mod pool.length
  winner[i] = pool.removeAt(k)`}</pre>
            <p>Entries come from the contract&apos;s Entered and Left events. Anyone can re-run this with the CSV and the block hash.</p>
          </details>
        </>
      )}
    </section>
  );
}

function Share({ url, title }: { url: string; title: string }) {
  const [done, setDone] = useState(false);
  const text = `"${title}" · one entry per human, verified with Binance Agent ID. Enter with your agent:`;
  const links = [
    { k: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
    { k: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { k: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}` },
  ];
  return (
    <section className={s.card}>
      <p className={s.cardKick}>Share the list</p>
      <div className={s.shareRow}>
        {links.map((l) => (
          <a key={l.k} className={s.shareBtn} href={l.href} target="_blank" rel="noreferrer">
            {l.k} ↗
          </a>
        ))}
        <button
          className={s.shareBtn}
          onClick={async () => {
            if (await writeClipboard(url)) {
              setDone(true);
              setTimeout(() => setDone(false), 1500);
            }
          }}
        >
          {done ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className={s.small}>Works anywhere a link does: posts, group chats, DMs, bios. No bot to install.</p>
    </section>
  );
}

function Builders({ room }: { room: string }) {
  const [done, setDone] = useState(false);
  return (
    <section className={s.card}>
      <p className={s.cardKick}>Use it on chain</p>
      <p className={s.small}>Gate a claim, a mint or a vote on this list from any contract on BNB Chain:</p>
      <pre className={s.code}>{`IWicket(${short(SITE.contract)})
  .isMember(${short(room)}, msg.sender)`}</pre>
      <button
        className={s.shareBtn}
        onClick={async () => {
          if (await writeClipboard(room)) {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }
        }}
      >
        {done ? "Copied" : "Copy room tag"}
      </button>
    </section>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children} ↗
    </a>
  );
}

function fmt(t: number) {
  return new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
}

function left(sec: number) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const x = sec % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(x)}`;
}

function ago(now: number, t: number) {
  if (!t) return "";
  const d = Math.max(0, now - t);
  if (d < 60) return `${d}s ago`;
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}
