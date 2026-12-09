"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { keccak256, toBytes } from "viem";
import { SITE, short } from "@/lib/site.ts";
import { keyPass, maskKey, parseKey } from "@/lib/wicket/keys.ts";
import type { Me, MeKey, MeSeat } from "@/lib/wicket/me.ts";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import { useLang } from "@/lib/i18n.tsx";
import s from "./me.module.css";

// My Wicket: one page for everything a holder has on Wicket. The owner signs in with their Agent ID:
// their own agent signs a short EIP-712 message (no transaction, no gas) and the site sets a signed
// session cookie. Anyone else who types a name only gets the public summary (badge and counts),
// never the seat list or key detail.

const WHO = "wicket-me";
const KEYS = "wicket-keys";
const SCAN = "https://bscscan.com";

type LocalList = { id: string; room: string };

function localKeys(): Record<string, { key: string }> {
  try {
    return JSON.parse(localStorage.getItem(KEYS) ?? "{}") as Record<string, { key: string }>;
  } catch {
    return {};
  }
}

function localLists(): LocalList[] {
  const out: LocalList[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? "";
      if (!k.startsWith("wicket-list:")) continue;
      const id = k.slice("wicket-list:".length);
      out.push({ id, room: keccak256(toBytes(`wicket:list:v1:${id}`)).toLowerCase() });
    }
  } catch {}
  return out;
}

const fmtDate = (t: number, zh: boolean) =>
  t ? new Date(t * 1000).toLocaleDateString(zh ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

type View = Me & { owner: boolean; signedIn: string | null };
type Challenge = { token: string; wallet: string; name: string; prompt: string };

export function Dashboard() {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const [session, setSession] = useState<string | null | undefined>(undefined);
  const [me, setMe] = useState<View | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [keys, setKeys] = useState<Record<string, { key: string }>>({});
  const [lists, setLists] = useState<LocalList[]>([]);
  const [signingIn, setSigningIn] = useState<string | null>(null);

  const tr = useRef(t);
  tr.current = t;
  const seq = useRef(0);

  const load = useCallback(async (w: string) => {
    const mine = ++seq.current;
    setBusy(true);
    setErr(null);
    const local = localKeys();
    setKeys(local);
    setLists(localLists());
    const services = Object.keys(local).join(",");
    const url = `/api/me?who=${encodeURIComponent(w)}${services ? `&services=${encodeURIComponent(services)}` : ""}`;
    let view: View | null = null;
    let error: string | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await fetch(url, { cache: "no-store" });
        const j = (await r.json()) as View & { error?: string };
        if (r.status === 429 && attempt < 3) {
          await new Promise((res) => setTimeout(res, 600));
          continue;
        }
        if (r.ok) view = j;
        else error = j.error ?? tr.current("Something went wrong. Try again.", "出了点问题，请重试。");
      } catch {
        error = tr.current("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。");
      }
      break;
    }
    if (mine !== seq.current) return; // a newer load started; let it win
    setMe(view);
    setErr(error);
    setBusy(false);
  }, []);

  // A signed-in session wins; otherwise a ?who= link opens the public view.
  useEffect(() => {
    void (async () => {
      let s: string | null = null;
      try {
        const r = await fetch("/api/me/session", { cache: "no-store" });
        s = ((await r.json()) as { wallet: string | null }).wallet;
      } catch {}
      setSession(s);
      let w: string | null = null;
      try {
        w = new URLSearchParams(location.search).get("who");
      } catch {}
      if (s || w) void load(w || s!);
    })();
  }, [load]);

  async function signOut() {
    await fetch("/api/me/session", { method: "DELETE" }).catch(() => null);
    try {
      localStorage.removeItem(WHO);
      const u = new URL(location.href);
      u.searchParams.delete("who");
      history.replaceState(null, "", u);
    } catch {}
    setSession(null);
    setMe(null);
    setErr(null);
  }

  function signedIn(wallet: string) {
    setSession(wallet.toLowerCase());
    setSigningIn(null);
    try {
      const u = new URL(location.href);
      u.searchParams.delete("who");
      history.replaceState(null, "", u);
    } catch {}
    void load(wallet);
  }

  function lookUp(w: string) {
    try {
      const u = new URL(location.href);
      u.searchParams.set("who", w);
      history.replaceState(null, "", u);
    } catch {}
    void load(w);
  }

  if (session === undefined || (busy && !me)) {
    return (
      <div className={s.loading} aria-busy="true">
        <span className={s.spin} />
        {t("Reading BNB Chain…", "正在读取 BNB Chain…")}
      </div>
    );
  }

  if (!me || signingIn !== null) {
    return <SignIn initial={signingIn ?? ""} onSignedIn={signedIn} onLookUp={lookUp} err={me ? null : err} />;
  }

  const keysOn = me.keys.filter((k) => k.pass);
  const shownKeys = me.keys.filter((k) => k.pass || keys[k.service]);

  return (
    <div className={s.dash}>
      <header className={s.who}>
        <div className={s.id}>
          <span className={s.avatar} aria-hidden>
            {(me.name ?? "0x").slice(0, 1).toUpperCase()}
          </span>
          <div>
            <h2 className={s.name}>{me.name ?? short(me.wallet)}</h2>
<p className={s.wallet}>
              {me.wallet ? (
                <a href={`${SCAN}/address/${me.wallet}`} target="_blank" rel="noreferrer">
                  {short(me.wallet)} ↗
                </a>
              ) : null}
              <span className={s.pill} data-ok={me.agentId || undefined}>
                {me.agentId ? t("Agent ID valid", "Agent ID 有效") : t("No valid Agent ID", "没有有效的 Agent ID")}
              </span>
              <span className={s.pill} data-me={me.owner || undefined} data-off={!me.owner || undefined}>
                {me.owner ? t("Signed in", "已登录") : t("Public view", "公开视图")}
              </span>
            </p>
          </div>
        </div>
        <div className={s.whoBtns}>
          <button className="btn btn-line" onClick={() => void load(me.wallet || me.name || "")} disabled={busy}>
            {busy ? t("Refreshing…", "刷新中…") : t("Refresh", "刷新")}
          </button>
          {session ? (
            <button className="btn btn-line" onClick={() => void signOut()}>
              {t("Sign out", "退出")}
            </button>
          ) : (
            <button className="btn btn-line" onClick={() => { setMe(null); history.replaceState(null, "", "/me"); }}>
              {t("Close", "关闭")}
            </button>
          )}
        </div>
      </header>
      {err && <p className={s.err}>{err}</p>}

      <ul className={s.tiles}>
        <li>
          <b>{me.seatsNow}</b>
          <span>{t("seats now", "当前席位")}</span>
        </li>
        <li>
          <b>{me.founding.id ? `#${me.founding.id}` : "–"}</b>
          <span>{t("Founding Human", "创始真人")}</span>
        </li>
        <li>
          <b>{keysOn.length}</b>
          <span>{t(keysOn.length === 1 ? "API key on" : "API keys on", "个 API 密钥已开启")}</span>
        </li>
        <li>
          <b>{me.everSeated ? t("Yes", "是") : t("Not yet", "还没有")}</b>
          <span>{t("counted as a human", "已计为真人")}</span>
        </li>
      </ul>

      <div className={s.grid}>
        <section className={s.panel}>
          <h3>{t("Founding Human badge", "创始真人徽章")}</h3>
          {me.founding.id ? (
            <div className={s.badge}>
              {me.founding.image && <img src={me.founding.image} alt={`Founding Human #${me.founding.id}`} />}
              <div>
                <p className={s.big}>#{me.founding.id}</p>
                <p className={s.sub}>
                  {me.founding.live
                    ? t("Soulbound to this wallet. It stays yellow while the Agent ID is held.", "灵魂绑定在这个钱包上。只要 Agent ID 仍被持有，它就保持黄色。")
                    : t("Red: this wallet no longer holds its Agent ID.", "红色：这个钱包已不再持有 Agent ID。")}
                </p>
                <p className={s.links}>
                  <Link href="/humans">{t("See the wall", "查看徽章墙")}</Link>
                  <a href={`${SCAN}/token/${SITE.humans}?a=${me.founding.id}`} target="_blank" rel="noreferrer">
                    BscScan ↗
                  </a>
                </p>
              </div>
            </div>
          ) : me.founding.onList ? (
            <div className={s.empty}>
              <p className={s.sub}>{t("On the founding list, so a badge can be minted. It's free apart from gas.", "在创始名单上，可以铸造一枚徽章。除了 Gas 外免费。")}</p>
              <Link className="btn btn-yellow" href="/humans">
                {t("Mint the badge", "铸造徽章")} <span className="arr">→</span>
              </Link>
            </div>
          ) : (
            <div className={s.empty}>
              <p className={s.sub}>{t("Join the founding list first, then mint the badge.", "先加入创始名单，再铸造徽章。")}</p>
              <Link className="btn btn-yellow" href={`/l/${SITE.foundingList}`}>
                {t("Join the founding list", "加入创始名单")} <span className="arr">→</span>
              </Link>
            </div>
          )}
        </section>

        {me.owner ? (
          <section className={s.panel}>
            <h3>{t("API keys", "API 密钥")}</h3>
            {shownKeys.length === 0 ? (
              <div className={s.empty}>
                <p className={s.sub}>{t("No Wicket keys yet. One key per human per API.", "还没有 Wicket 密钥。每个真人每个 API 一把。")}</p>
                <Link className="btn btn-yellow" href="/keys">
                  {t("Get an API key", "获取 API 密钥")} <span className="arr">→</span>
                </Link>
              </div>
            ) : (
              <ul className={s.keys}>
                {shownKeys.map((k) => (
                  <KeyRow key={k.service} k={k} local={keys[k.service]?.key} />
                ))}
              </ul>
            )}
            <AddKey me={me} onSaved={() => void load(me.wallet)} />
          </section>
        ) : (
          <section className={`${s.panel} ${s.locked}`}>
            <h3>{t("Seats and API keys", "席位和 API 密钥")}</h3>
            <p className={s.sub}>
              {t(
                "Only the owner sees which seats and keys this Agent ID holds. Signing in takes one signature from the owner's own agent: free, and not a transaction.",
                "只有所有者能看到这个 Agent ID 持有哪些席位和密钥。登录只需所有者自己的 Agent 签一次名：免费，也不是交易。",
              )}
            </p>
            <button className="btn btn-yellow" onClick={() => setSigningIn(me.name ?? me.wallet)}>
              {t(`This is me: sign in as ${me.name ?? short(me.wallet)}`, `这是我：以 ${me.name ?? short(me.wallet)} 登录`)} <span className="arr">→</span>
            </button>
          </section>
        )}
      </div>

      {me.owner && (
        <section className={s.panel}>
          <h3>
            {t("Your seats", "你的席位")} <span className={s.count}>{me.seats.length}</span>
          </h3>
          {me.seats.length === 0 ? (
            <div className={s.empty}>
              <p className={s.sub}>{t("No seats yet. Verify in a group, enter a list or turn on a key.", "还没有席位。去群里验证、加入名单或开启一把密钥。")}</p>
              <Link className="btn btn-yellow" href="/start">
                {t("Get started", "开始")} <span className="arr">→</span>
              </Link>
            </div>
          ) : (
            <ul className={s.seats}>
              {me.seats.map((seat) => (
                <SeatRow key={seat.room} seat={seat} lists={lists} zh={zh} />
              ))}
            </ul>
          )}
          {me.partial && (
            <p className={s.fine}>{t("Some recent seats may be missing: BNB Chain's log service was slow. Refresh in a minute.", "最近的部分席位可能缺失：BNB Chain 日志服务较慢，请稍后刷新。")}</p>
          )}
          <p className={s.fine}>
            {t(
              "Telegram groups and Discord servers are private rooms: the chain only stores a hash, so only you know which community a seat is for.",
              "Telegram 群和 Discord 服务器是私密房间：链上只存一个哈希，所以只有你知道某个席位属于哪个社区。",
            )}
          </p>
        </section>
      )}

      <section className={s.next}>
        <Link href="/lists">{t("Make a list", "创建名单")} →</Link>
        <Link href="/keys">{t("Get an API key", "获取 API 密钥")} →</Link>
        <Link href="/humans">{t("Founding Humans", "创始真人")} →</Link>
        <Link href="/start">{t("Verify in a chat", "在群里验证")} →</Link>
      </section>
    </div>
  );
}

function SignIn({ initial, onSignedIn, onLookUp, err: outerErr }: { initial: string; onSignedIn: (wallet: string) => void; onLookUp: (who: string) => void; err: string | null }) {
  const { t } = useLang();
  const [who, setWho] = useState(initial);
  const [ch, setCh] = useState<Challenge | null>(null);
  const [sig, setSig] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!who.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/me/signin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ who: who.trim() }) });
      const j = (await r.json()) as Challenge & { error?: string };
      if (!r.ok) setErr(j.error ?? t("Something went wrong. Try again.", "出了点问题，请重试。"));
      else {
        setCh(j);
        setCopied(false);
        setSig("");
      }
    } catch {
      setErr(t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。"));
    }
    setBusy(false);
  }

  async function finish(e: React.FormEvent) {
    e.preventDefault();
    if (!ch || !sig.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/me/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: ch.token, signature: sig.trim() }) });
      const j = (await r.json()) as { wallet?: string; error?: string };
      if (!r.ok || !j.wallet) setErr(j.error ?? t("That signature didn't work.", "这个签名无效。"));
      else {
        try {
          localStorage.setItem(WHO, ch.name);
        } catch {}
        onSignedIn(j.wallet);
      }
    } catch {
      setErr(t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。"));
    }
    setBusy(false);
  }

  async function copy() {
    if (ch && (await writeClipboard(ch.prompt))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  }

  return (
    <div className={s.signin}>
      <div className={s.card}>
        <p className={s.step}>
          <b>1</b> {t("Sign in with your Agent ID", "用你的 Agent ID 登录")}
        </p>
        <p className={s.sub}>
          {t(
            "Your agent signs a short message with your Agentic Wallet. It's free and it isn't a transaction. Only the wallet that holds the Agent ID can sign it, so nobody can sign in as you.",
            "你的 Agent 用你的 Agentic Wallet 签一条短消息。免费，也不是交易。只有持有该 Agent ID 的钱包能签名，所以没人能冒充你登录。",
          )}
        </p>
        <form className={s.ask} onSubmit={start}>
          <input
            value={who}
            onChange={(e) => {
              setWho(e.target.value);
              setCh(null);
            }}
            placeholder={t("yourname.ai", "yourname.ai")}
            spellCheck={false}
            autoCapitalize="off"
            autoFocus
            maxLength={100}
            aria-label={t("Your Agent ID name", "你的 Agent ID 名称")}
          />
          <button className="btn btn-yellow" disabled={busy || !who.trim()}>
            {busy && !ch ? t("Preparing…", "准备中…") : t("Get my sign-in message", "获取登录消息")}
          </button>
        </form>
        {!ch && (err || outerErr) && <p className={s.err}>{err || outerErr}</p>}
      </div>

      {ch && (
        <div className={s.card}>
          <p className={s.step}>
            <b>2</b> {t("Send this to your agent", "把这段发给你的 Agent")}
          </p>
          <pre className={s.prompt}>{ch.prompt}</pre>
          <button className="btn btn-yellow" onClick={() => void copy()}>
            {copied ? t("Copied. Paste it to your agent", "已复制，粘贴给你的 Agent") : t("Copy for my agent", "复制给我的 Agent")}
          </button>
          <p className={s.fine}>
            {t(
              "Your agent previews the message, you confirm, and it shows a signature (a long 0x… string). Developer Mode must be on. The message expires in 15 minutes.",
              "你的 Agent 会先预览消息，你确认后它会显示一个签名（很长的 0x… 字符串）。需开启开发者模式。消息 15 分钟内有效。",
            )}
          </p>
        </div>
      )}

      {ch && (
        <form className={s.card} onSubmit={finish}>
          <p className={s.step}>
            <b>3</b> {t("Paste the signature", "粘贴签名")}
          </p>
          <textarea
            className={s.sigBox}
            value={sig}
            onChange={(e) => setSig(e.target.value)}
            placeholder="0x…"
            spellCheck={false}
            rows={3}
            aria-label={t("Signature", "签名")}
          />
          <button className="btn btn-yellow" disabled={busy || !sig.trim()}>
            {busy ? t("Checking…", "检查中…") : t(`Sign in as ${ch.name}`, `以 ${ch.name} 登录`)}
          </button>
          {err && <p className={s.err}>{err}</p>}
        </form>
      )}

      <p className={s.fine}>
        {t("Just looking?", "只是看看？")}{" "}
        <button className={s.linkBtn} onClick={() => who.trim() && onLookUp(who.trim())} disabled={!who.trim()}>
          {t("See the public view of this Agent ID", "查看这个 Agent ID 的公开视图")}
        </button>{" "}
        · {t("No Agent ID yet?", "还没有 Agent ID？")} <Link href="/start">{t("Get one in five minutes", "五分钟拿到一个")}</Link>
      </p>
    </div>
  );
}

function KeyRow({ k, local }: { k: MeKey; local?: string }) {
  const { t } = useLang();
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const localPass = local ? keyPass(local).toLowerCase() : null;
  const here = !!(local && k.pass && localPass === k.pass.toLowerCase());
  const state = k.pass ? (local && !here ? "other" : "live") : "off";
  async function copy(what: string, text: string) {
    if (await writeClipboard(text)) {
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    }
  }
  return (
    <li className={s.key}>
      <div className={s.keyTop}>
        <b>{k.service}</b>
        <span className={s.pill} data-ok={state !== "off" || undefined} data-off={state === "off" || undefined}>
          {state === "off" ? t("Off", "未开启") : t("Live", "已开启")}
        </span>
      </div>
      {k.pass && (
        <p className={s.mono}>
          {t("Fingerprint", "指纹")} {k.pass.slice(0, 10)}…{k.pass.slice(-6)}
        </p>
      )}
      <p className={s.sub}>
        {here
          ? t("This key is saved in this browser.", "这把密钥保存在这个浏览器里。")
          : k.pass
            ? state === "other"
              ? t(
                  "Your live key was made on another device. This browser has a different key saved that was never turned on. Paste your live key below to keep it here.",
                  "你的有效密钥是在其他设备上生成的。这个浏览器里保存的是另一把从未开启的密钥。在下方粘贴你的有效密钥即可保存到这里。",
                )
              : t("Made on another device. Paste it below to keep it here too.", "在其他设备上生成。可在下方粘贴，保存到这里。")
            : t("No key is on for this API.", "这个 API 还没有开启密钥。")}
      </p>
      <div className={s.keyBtns}>
        {here && local && (
          <>
            <button className="btn btn-line" onClick={() => setShow((v) => !v)}>
              {show ? t("Hide key", "隐藏密钥") : t("Show key", "显示密钥")}
            </button>
            <button className="btn btn-line" onClick={() => void copy("key", local)}>
              {copied === "key" ? t("Copied", "已复制") : t("Copy key", "复制密钥")}
            </button>
          </>
        )}
        {k.pass ? (
          <button className="btn btn-line" onClick={() => void copy("off", k.off.prompt)} title={k.off.prompt}>
            {copied === "off" ? t("Copied. Paste it to your agent", "已复制，粘贴给你的 Agent") : t("Turn off (copy for my agent)", "关闭（复制给我的 Agent）")}
          </button>
        ) : (
          <Link className="btn btn-line" href="/keys">
            {t("Make a key", "生成密钥")}
          </Link>
        )}
      </div>
      {show && here && local && <code className={s.secret}>{local}</code>}
      {!show && here && local && <code className={s.secret}>{maskKey(local)}</code>}
    </li>
  );
}

function AddKey({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const p = parseKey(v.trim());
    if (!p) {
      setMsg({ ok: false, text: t("That isn't a Wicket key (wk_service_…).", "这不是 Wicket 密钥（wk_service_…）。") });
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/keys/check`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: p.key }),
      });
      const j = (await r.json()) as { state?: string; holder?: string; error?: string };
      if (!r.ok) setMsg({ ok: false, text: j.error ?? t("Couldn't check that key.", "无法检查这把密钥。") });
      else if (j.state === "live" && j.holder?.toLowerCase() !== me.wallet.toLowerCase())
        setMsg({ ok: false, text: t("That key is on, but for another wallet.", "这把密钥已开启，但属于另一个钱包。") });
      else {
        const all = localKeys();
        all[p.service] = { key: p.key };
        localStorage.setItem(KEYS, JSON.stringify(all));
        setMsg({ ok: true, text: t("Saved in this browser.", "已保存在这个浏览器中。") });
        setV("");
        onSaved();
      }
    } catch {
      setMsg({ ok: false, text: t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。") });
    }
    setBusy(false);
  }

  if (!open)
    return (
      <button className={s.linkBtn} onClick={() => setOpen(true)}>
        {t("Have a key from another device? Add it here", "有其他设备上的密钥？在这里添加")}
      </button>
    );
  return (
    <form className={s.addKey} onSubmit={save}>
      <div className={s.ask}>
        <input
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="wk_human-check_…"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-label={t("Wicket key", "Wicket 密钥")}
        />
        <button className="btn btn-line" disabled={busy || !v.trim()}>
          {busy ? t("Checking…", "检查中…") : t("Add", "添加")}
        </button>
      </div>
      <p className={s.fine}>{t("It stays in this browser. Only its fingerprint is sent to check it.", "它只保存在这个浏览器里。检查时只发送它的指纹。")}</p>
      {msg && <p className={msg.ok ? s.ok : s.err}>{msg.text}</p>}
    </form>
  );
}

function SeatRow({ seat, lists, zh }: { seat: MeSeat; lists: LocalList[]; zh: boolean }) {
  const { t } = useLang();
  const list = seat.kind === "room" ? lists.find((l) => l.room === seat.room.toLowerCase()) : undefined;
  let title: string;
  let sub: string;
  let href: string | null = null;
  if (seat.kind === "founding") {
    title = t("Wicket founding humans", "Wicket 创始真人名单");
    sub = t("Wicket List", "Wicket 名单");
    href = `/l/${SITE.foundingList}`;
  } else if (seat.kind === "key") {
    title = t(`API key: ${seat.service}`, `API 密钥：${seat.service}`);
    sub = t("Wicket Keys", "Wicket 密钥");
    href = "/keys";
  } else if (list) {
    title = t("A Wicket List you entered", "你加入的 Wicket 名单");
    sub = t("Wicket List", "Wicket 名单");
    href = `/l/${list.id}`;
  } else {
    title = t("Private room", "私密房间");
    sub = t("A Telegram group, Discord server or Wicket List", "Telegram 群、Discord 服务器或 Wicket 名单");
  }
  return (
    <li className={s.seat}>
      <span className={s.dot} data-kind={seat.kind} aria-hidden />
      <div className={s.seatMain}>
        {href ? (
          <Link href={href} className={s.seatTitle}>
            {title}
          </Link>
        ) : (
          <span className={s.seatTitle}>{title}</span>
        )}
        <span className={s.seatSub}>{sub}</span>
      </div>
      <div className={s.seatMeta}>
        <span>{fmtDate(seat.time, zh)}</span>
        <a href={`${SCAN}/tx/${seat.tx}`} target="_blank" rel="noreferrer">
          {t("tx", "交易")} ↗
        </a>
      </div>
    </li>
  );
}
