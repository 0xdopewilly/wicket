"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ListError, ListView, Ticket } from "@/lib/wicket/list-types.ts";
import { SITE, short } from "@/lib/site.ts";
import { Odometer } from "@/components/Odometer.tsx";
import { PromptCard } from "@/components/agent/PromptCard.tsx";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import a from "@/components/agent/agent.module.css";
import { useLang } from "@/lib/i18n.tsx";
import { listErrorZh } from "./listErrors.ts";
import s from "./ListPage.module.css";

// A Wicket List: one entry per human, anywhere a link can go. A strip of seats fills as people
// enter; the I waits over the next empty seat and drops in when yours lands. Entries are read
// from BNB Chain and re-checked; a draw at close is seeded by a block hash nobody knows ahead.

const STRIP = 24;
const LABEL = /^[A-Za-z0-9_.]{0,15}$/;

/** An error to show: the API's (English, mapped to Chinese in listErrors.ts) or one made here with its own Chinese. */
type Msg = { error: string; code?: string; zh?: string };

export function ListPage({ id, url }: { id: string; url: string }) {
  const { t, zh } = useLang();
  const key = `wicket-list:${id}`;
  const [view, setView] = useState<ListView | null>(null);
  const [err, setErr] = useState<Msg | null>(null);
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
            setErr(j as ListError);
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
    if (!LABEL.test(l))
      return setErr({ error: "Handles can use letters, numbers, _ and . (15 at most).", zh: "用户名只能包含字母、数字、_ 和 .（最多 15 个字符）。" });
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/lists/${id}/ticket${l ? `?label=${encodeURIComponent(l)}` : ""}`, { cache: "no-store" });
      const j = (await r.json()) as Ticket | ListError;
      if (!r.ok) setErr(j as ListError);
      else {
        setTicket(j as Ticket);
        setCopied(false);
        try {
          localStorage.setItem(key, JSON.stringify(j));
        } catch {}
      }
    } catch {
      setErr({ error: "Couldn't reach Wicket. Try again.", zh: "无法连接 Wicket，请重试。" });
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
  const errText = err ? (zh ? (err.zh ?? listErrorZh(err)) : err.error) : null;

  return (
    <main className={s.page}>
      <div className="wrap">
        <div className={s.top}>
          <span className={s.chip}>
            <i /> {t("Wicket List · one entry per human", "Wicket 名单 · 每人限报一次")}
          </span>
          <Status closes={closes} closed={closed} now={now} />
        </div>

        <header className={s.head}>
          <h1 className={s.title}>{meta?.title ?? (err ? t("List not found", "找不到这份名单") : t("Reading BNB Chain", "正在读取 BNB Chain"))}</h1>
          <div className={s.count}>
            <span className={s.big}>
              <Odometer value={seats} />
            </span>
            <span className={s.countLabel}>
              {t(seats === 1 ? "human on this list" : "humans on this list", "人已在名单上")}
              <small>{t("each one a different Binance Agent ID, checked on BNB Chain", "每人一个不同的 Binance Agent ID，均在 BNB Chain 上核验")}</small>
            </span>
          </div>
        </header>

        {id === SITE.foundingList && (
          <a className={s.founding} href="/humans">
            <b>{t("Founding Human badge", "创始真人徽章")}</b>
            <span>
              {t(
                "Everyone on this list can mint a soulbound badge, once. The badge contract checks this list on BNB Chain before it mints.",
                "名单上的每个人都可以铸造一枚灵魂绑定徽章，每人一次。徽章合约会在铸造前到 BNB Chain 上核对这份名单。",
              )}
            </span>
            <i className="arr">→</i>
          </a>
        )}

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

        {err && !meta && <p className={s.err}>{errText}</p>}

        <div className={s.grid}>
          <div className={s.main}>
            {meta && isIn && mine && (
              <section className={`${a.card} ${s.mineCard}`}>
                <p className={a.step}>
                  <b>✓</b> {t("You're on the list", "你已在名单上")}
                </p>
                <dl className={s.dl}>
                  {mine.name && <Row k="Agent ID" v={<span className="y">{mine.name}.ai</span>} />}
                  {ticket?.label && <Row k={t("Handle", "用户名")} v={`@${ticket.label}`} />}
                  {mine.holder && <Row k="Agentic Wallet" v={<Ext href={`https://bscscan.com/address/${mine.holder}`}>{short(mine.holder)}</Ext>} />}
                  {mine.block && mine.tx && <Row k={t("Entered in block", "报名区块")} v={<Ext href={`https://bscscan.com/tx/${mine.tx}`}>{mine.block.toLocaleString("en-US")}</Ext>} />}
                </dl>
                <p className={a.hint}>
                  {t(
                    "One entry per Agent ID: this list will refuse a second one from you, whatever account you use.",
                    "每个 Agent ID 只能报名一次：无论你换哪个账号，这份名单都会拒绝你的第二次报名。",
                  )}
                  {meta.winners > 0 && !closed ? t(" You're in the draw.", "你已进入开奖池。") : ""}
                </p>
              </section>
            )}

            {meta && !isIn && !closed && !ticket && (
              <section className={a.card}>
                <p className={a.step}>
                  <b>1</b> {t("Get your ticket", "领取入场券")}
                </p>
                <p className={a.hint}>
                  {zh ? (
                    <>
                      填写你想显示在报名旁的用户名，比如你的 X 用户名。可以不填，它只是个标签：证明你是一个真人的，是你的 Agent ID。第一次用？大约五分钟就能{" "}
                      <a href="/start" className={s.startLink}>
                        设置好你的 Agent
                      </a>
                      。
                    </>
                  ) : (
                    <>
                      Add the handle you want shown next to your entry, like your X username. It&apos;s optional, and it&apos;s only a label:
                      your Agent ID is what proves you&apos;re one person. First time?{" "}
                      <a href="/start" className={s.startLink}>
                        Set up your agent
                      </a>{" "}
                      in about five minutes.
                    </>
                  )}
                </p>
                <form className={a.form} onSubmit={getTicket}>
                  <input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={t("@handle (optional)", "@用户名（可选）")}
                    maxLength={16}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-label={t("Handle to show on the list", "显示在名单上的用户名")}
                  />
                  <button className="btn btn-yellow" disabled={busy}>
                    {busy ? t("Making it", "生成中") : t("Get my ticket", "领取我的入场券")}
                  </button>
                </form>
                {err && <p className={a.bad}>{errText}</p>}
              </section>
            )}

            {meta && !isIn && !closed && ticket && (
              <>
                {mine?.state === "taken" && (
                  <p className={s.notice}>
                    {t("Another Agent ID used this ticket first. ", "这张入场券已被另一个 Agent ID 抢先使用。")}
                    <button onClick={startOver}>{t("Get a new ticket", "重新领取一张")}</button>
                  </p>
                )}
                {mine?.state === "stale" && (
                  <p className={s.notice}>
                    {t(
                      "The wallet behind this entry no longer has an Agent ID. Send the same call from the wallet that has yours now; it takes the entry over.",
                      "这条报名对应的钱包已不再持有 Agent ID。请用现在持有你 Agent ID 的钱包发送同一笔调用，它会接管这条报名。",
                    )}
                  </p>
                )}
                <PromptCard
                  step="2"
                  title={`${t("Send this to your agent", "把这段发给你的 Agent")}${ticket.label ? ` · @${ticket.label}` : ""}`}
                  prompt={ticket.prompt}
                  to={ticket.to}
                  calldata={ticket.calldata}
                  copied={copied}
                  onCopied={() => setCopied(true)}
                />
                {waiting && (
                  <p className={s.watch}>
                    <i /> {t("Watching BNB Chain for your entry. Keep this page open.", "正在 BNB Chain 上等待你的报名，请保持此页面打开。")}
                  </p>
                )}
                <WalletCheck
                  url={`/api/lists/${id}/check`}
                  step="3"
                  extra={ticket ? { pass: ticket.pass } : undefined}
                  action={t("get on the list", "加入这份名单")}
                />
                <button className={s.reset} onClick={startOver}>
                  {t("Start over with a different handle", "换个用户名重新开始")}
                </button>
              </>
            )}

            {meta && closed && !isIn && (
              <section className={a.card}>
                <p className={a.step}>
                  <b>×</b> {t("This list is closed", "这份名单已截止")}
                </p>
                <p className={a.hint}>
                  {t(
                    `It stopped taking entries on ${fmt(closes, zh)}. The entries below are final.`,
                    `已于 ${fmt(closes, zh)} 停止报名，下方报名记录为最终结果。`,
                  )}
                </p>
              </section>
            )}

            {view && <Entries view={view} shown={shown} filter={filter} setFilter={setFilter} myPass={pass} id={id} now={now} />}
          </div>

          <aside className={s.side}>
            {meta && meta.winners > 0 && <Draw view={view} now={now} />}
            {meta && <Share url={url} title={meta.title} />}
            {meta && <Builders room={meta.room} />}
            <p className={s.safety}>
              {t(
                "Lists are made by anyone; Wicket doesn't check who made this one. Entering is one call to the Wicket contract with value 0: no tokens, no approvals, nothing to sign anywhere else.",
                "名单人人都能创建，Wicket 不核查创建者是谁。报名只是对 Wicket 合约的一次调用，金额为 0：不涉及代币，不需要授权，也不用在别处签名。",
              )}
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Status({ closes, closed, now }: { closes: number; closed: boolean; now: number }) {
  const { t, zh } = useLang();
  if (!closes)
    return (
      <span className={s.status} data-s="open">
        {t("Open · no closing time", "进行中 · 不设截止时间")}
      </span>
    );
  if (closed || now >= closes)
    return (
      <span className={s.status} data-s="closed">
        {t(`Closed ${fmt(closes, zh)}`, `已于 ${fmt(closes, zh)} 截止`)}
      </span>
    );
  return (
    <span className={s.status} data-s="open">
      {t("Closes in ", "距截止 ")}
      <b>{left(closes - now, zh)}</b>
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
  const { t, zh } = useLang();
  return (
    <section className={s.board}>
      <div className={s.boardTop}>
        <p>
          {t("Entries", "报名记录")} <b>{view.total.toLocaleString("en-US")}</b>
        </p>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t("Find a name, handle or wallet", "搜索名字、用户名或钱包")}
          aria-label={t("Filter entries", "筛选报名记录")}
        />
        <BadgeCopy id={id} />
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
            <span className={s.when}>{ago(now, e.time, zh)}</span>
            <span className={s.ok}>{e.valid ? "✓" : t("lost ID", "ID 已失效")}</span>
            <a
              href={`https://bscscan.com/tx/${e.tx}`}
              target="_blank"
              rel="noreferrer"
              className={s.tx}
              aria-label={t("Transaction on BscScan", "在 BscScan 查看交易")}
            >
              ↗
            </a>
          </li>
        ))}
        {shown.length === 0 && (
          <li className={s.empty}>
            {filter
              ? t("Nobody matches that.", "没有匹配的结果。")
              : t("No entries yet. Be the first human on this list.", "还没有人报名。来做这份名单上的第一个真人。")}
          </li>
        )}
      </ol>
      {view.total > view.entries.length && (
        <p className={s.more2}>
          {t(
            `Showing the newest ${view.entries.length}. The CSV has all ${view.total}.`,
            `显示最新的 ${view.entries.length} 条，CSV 里有全部 ${view.total} 条。`,
          )}
        </p>
      )}
    </section>
  );
}

function Draw({ view, now }: { view: ListView | null; now: number }) {
  const { t, zh } = useLang();
  const d = view?.draw;
  const w = view?.meta.winners ?? 0;
  return (
    <section className={`${s.card} ${s.draw}`}>
      <p className={s.cardKick}>{t(`Draw · ${w} winner${w === 1 ? "" : "s"}`, `开奖 · ${w} 位中奖者`)}</p>
      {!d || d.status === "pending" ? (
        <>
          <p className={s.drawBig}>{view ? (view.meta.closes > now ? left(view.meta.closes - now, zh) : t("Drawing", "开奖中")) : "··"}</p>
          <p className={s.small}>
            {t(
              "Drawn the moment the list closes. The seed is the hash of the first BNB Chain block after closing time, so nobody knows it in advance, including whoever made the list.",
              "名单一截止就开奖。种子是截止后第一个 BNB Chain 区块的哈希，事先没人能知道，名单创建者也不例外。",
            )}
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
            {d.winners.length === 0 && <li>{t("Nobody entered before closing.", "截止前无人报名。")}</li>}
          </ol>
          <dl className={s.dl}>
            <Row k={t("Pool", "参与池")} v={t(`${d.pool} entries before close`, `截止前共 ${d.pool} 条报名`)} />
            <Row k={t("Seed block", "种子区块")} v={<Ext href={`https://bscscan.com/block/${d.closeBlock}`}>{d.closeBlock.toLocaleString("en-US")}</Ext>} />
            <Row k={t("Block hash", "区块哈希")} v={<code>{short(d.seedHash)}</code>} />
          </dl>
          <details className={s.verify}>
            <summary>{t("Check the draw yourself", "自己核验开奖")}</summary>
            <pre>{`seed = keccak256(blockHash ‖ room)
pool = entries before block ${d.closeBlock},
       in (block, log index) order
for i in 0..${w - 1}:
  k = keccak256(seed ‖ uint256(i)) mod pool.length
  winner[i] = pool.removeAt(k)`}</pre>
            <p>
              {t(
                "Entries come from the contract's Entered and Left events. Anyone can re-run this with the CSV and the block hash.",
                "报名记录来自合约的 Entered 和 Left 事件。任何人都能用 CSV 和区块哈希重新算一遍。",
              )}
            </p>
          </details>
        </>
      )}
    </section>
  );
}

function Share({ url, title }: { url: string; title: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  const text = t(
    `"${title}" · one entry per human, verified with Binance Agent ID. Enter with your agent:`,
    `“${title}” · 每人限报一次，由 Binance Agent ID 验证。用你的 Agent 报名：`,
  );
  const links = [
    { k: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
    { k: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { k: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}` },
  ];
  return (
    <section className={s.card}>
      <p className={s.cardKick}>{t("Share the list", "分享名单")}</p>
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
          {done ? t("Copied", "已复制") : t("Copy link", "复制链接")}
        </button>
      </div>
      <p className={s.small}>
        {t(
          "Works anywhere a link does: posts, group chats, DMs, bios. No bot to install.",
          "链接能发到哪里，它就能用在哪里：帖子、群聊、私信、个人简介。无需安装机器人。",
        )}
      </p>
    </section>
  );
}

function Builders({ room }: { room: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  return (
    <section className={s.card}>
      <p className={s.cardKick}>{t("Use it on chain", "在链上使用")}</p>
      <p className={s.small}>
        {t(
          "Gate a claim, a mint or a vote on this list from any contract on BNB Chain:",
          "BNB Chain 上的任何合约都能用这份名单，为领取、铸造或投票设置门槛：",
        )}
      </p>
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
        {done ? t("Copied", "已复制") : t("Copy room tag", "复制房间标识")}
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

function fmt(t: number, zh = false) {
  return new Date(t * 1000).toLocaleString(zh ? "zh-CN" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

function left(sec: number, zh = false) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const x = sec % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  if (d > 0) return zh ? `${d}天 ${p(h)}时 ${p(m)}分` : `${d}d ${p(h)}h ${p(m)}m`;
  return `${p(h)}:${p(m)}:${p(x)}`;
}

function ago(now: number, t: number, zh = false) {
  if (!t) return "";
  const d = Math.max(0, now - t);
  if (d < 60) return zh ? `${d} 秒前` : `${d}s ago`;
  if (d < 3600) return zh ? `${Math.floor(d / 60)} 分钟前` : `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return zh ? `${Math.floor(d / 3600)} 小时前` : `${Math.floor(d / 3600)}h ago`;
  return zh ? `${Math.floor(d / 86400)} 天前` : `${Math.floor(d / 86400)}d ago`;
}

/** Copies a live badge for this list (Markdown) to put on a site or README. */
function BadgeCopy({ id }: { id: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  const md = `[![Wicket List](${SITE.url}/badge/list/${id}.svg)](${SITE.url}/l/${id})`;
  return (
    <button
      className={s.csv}
      title={t("Copy a live badge (Markdown) for your site or README", "复制实时徽章（Markdown），可放在网站或 README 上")}
      onClick={async () => {
        if (await writeClipboard(md)) {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        }
      }}
    >
      {done ? t("Copied", "已复制") : t("Badge", "徽章")}
    </button>
  );
}
