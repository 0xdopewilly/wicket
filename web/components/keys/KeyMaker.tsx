"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_SERVICE, cleanService, keyPass, maskKey, newKey, parseKey, type KeyState } from "@/lib/wicket/keys.ts";
import type { KeyStatus, KeyTicket } from "@/lib/wicket/keys-env.ts";
import { PromptCard } from "@/components/agent/PromptCard.tsx";
import { WalletCheck } from "@/components/agent/WalletCheck.tsx";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import { useLang } from "@/lib/i18n.tsx";
import s from "./keys.module.css";

// The live demo on /keys: make a key in this browser, hand your agent the one call that turns it
// on, watch BNB Chain flip it to live, then call a real API with it. The key is stored in this
// browser only; Wicket's server sees its fingerprint (the pass), same as the chain.

const STORE = "wicket-keys";
const SITE = "https://getwicket.vercel.app";

type Saved = { key: string };

function load(service: string): Saved | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, Saved>;
    const v = all[service];
    return v && parseKey(v.key)?.service === service ? v : null;
  } catch {
    return null;
  }
}
function save(service: string, v: Saved | null) {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, Saved>;
    if (v) all[service] = v;
    else delete all[service];
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {}
}

export function KeyMaker() {
  const { t } = useLang();
  const [service, setService] = useState(DEMO_SERVICE);
  const [draft, setDraft] = useState(DEMO_SERVICE);
  const [key, setKey] = useState<string | null>(null);
  const [ticket, setTicket] = useState<KeyTicket | null>(null);
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const poll = useRef<number | null>(null);

  const fetchTicket = useCallback(async (svc: string, k: string) => {
    const r = await fetch("/api/keys/ticket", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ service: svc, pass: keyPass(k) }) });
    if (!r.ok) throw new Error("ticket");
    setTicket((await r.json()) as KeyTicket);
  }, []);

  const check = useCallback(async (k: string) => {
    const r = await fetch("/api/keys/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: k }) });
    if (r.ok) setStatus((await r.json()) as KeyStatus);
  }, []);

  // Restore a key made earlier in this browser.
  useEffect(() => {
    const v = load(DEMO_SERVICE);
    if (v) {
      setKey(v.key);
      fetchTicket(DEMO_SERVICE, v.key).catch(() => {});
      check(v.key).catch(() => {});
    }
  }, [fetchTicket, check]);

  // Watch the chain until the key is live (every 4 s while the tab is visible).
  useEffect(() => {
    if (!key || status?.state === "live") return;
    const tick = () => {
      if (document.visibilityState === "visible") check(key).catch(() => {});
    };
    poll.current = window.setInterval(tick, 4000);
    return () => {
      if (poll.current) window.clearInterval(poll.current);
    };
  }, [key, status?.state, check]);

  async function make() {
    const svc = cleanService(draft);
    if (!svc) {
      setErr(t("An API name is lowercase letters, numbers, dots or hyphens, like api.example.com.", "API 名称只能包含小写字母、数字、点或连字符，例如 api.example.com。"));
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const k = newKey(svc);
      await fetchTicket(svc, k);
      save(svc, { key: k });
      setService(svc);
      setKey(k);
      setStatus({ service: svc, state: "pending" });
      setCopied(false);
      setShown(false);
    } catch {
      setErr(t("Couldn't reach Wicket. Try again.", "无法连接 Wicket，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    save(service, null);
    setKey(null);
    setTicket(null);
    setStatus(null);
    setCopied(false);
  }

  const state: KeyState = status?.state ?? "pending";

  if (!key || !ticket) {
    return (
      <section className={s.maker}>
        <p className={s.tag}>{t("Live demo · BNB Chain mainnet", "现场演示 · BNB Chain 主网")}</p>
        <h2 className={s.h2}>{t("Get a key for the Human Check API", "为 Human Check API 领取一把密钥")}</h2>
        <p className={s.sub}>
          {t(
            "A real API on this site that answers one question: is this wallet a unique human? It only takes Wicket keys, so it gives out one key per human.",
            "本站上一个真实的 API，只回答一个问题：这个钱包是不是一个独立的真人？它只接受 Wicket 密钥，所以每个真人只能领一把。",
          )}
        </p>
        <button className={`btn btn-yellow ${s.big}`} onClick={make} disabled={busy}>
          {busy ? t("Making your key…", "正在生成密钥…") : t("Make my key", "生成我的密钥")}
        </button>
        <details className={s.other}>
          <summary>{t("Building your own API? Make a key for it instead", "在做自己的 API？为它生成密钥")}</summary>
          <label className={s.field}>
            <span>{t("API name (ideally your domain)", "API 名称（最好用你的域名）")}</span>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} autoCapitalize="off" placeholder="api.example.com" maxLength={60} />
          </label>
        </details>
        {err && <p className={s.err}>{err}</p>}
        <p className={s.fine}>
          {t(
            "Your key is made in this browser and stays here. Only its fingerprint goes to BNB Chain.",
            "密钥在你的浏览器里生成并只保存在这里。上链的只是它的指纹。",
          )}
        </p>
      </section>
    );
  }

  return (
    <div className={s.flow}>
      <section className={s.keycard} data-state={state}>
        <div className={s.keyhead}>
          <span className={s.badge} data-state={state}>
            <i />
            {
              {
                live: t("Live", "已启用"),
                pending: t("Waiting for your agent", "等待你的 Agent"),
                revoked: t("Turned off", "已停用"),
                lost: t("Agent ID gone", "Agent ID 已失效"),
              }[state]
            }
          </span>
          <span className={s.svc}>{service}</span>
        </div>
        <code className={s.key}>{shown ? key : maskKey(key)}</code>
        <div className={s.row}>
          <button className={s.mini} onClick={() => setShown((v) => !v)}>
            {shown ? t("Hide", "隐藏") : t("Show", "显示")}
          </button>
          <CopyBtn text={key} label={t("Copy key", "复制密钥")} />
        </div>
        {state === "live" && status?.holder && (
          <p className={s.backed}>
            {t("Backed by", "背后是")} <b>{status.handle ? `${status.handle}.ai` : status.holder}</b>
            {t(". One human, one key for this API.", "。一个真人，这个 API 只有一把密钥。")}
          </p>
        )}
        {state === "pending" && (
          <p className={s.backed}>{t("Checking BNB Chain every few seconds. It turns live the moment your agent's call lands.", "每隔几秒检查一次 BNB Chain。你的 Agent 的调用一上链，它就会启用。")}</p>
        )}
        {state === "revoked" && <p className={s.backed}>{t("This key was turned off on chain. Make a new one.", "这把密钥已在链上停用。请生成一把新的。")}</p>}
        {state === "lost" && <p className={s.backed}>{t("The wallet behind it no longer holds an Agent ID, so the key stopped working.", "它背后的钱包已不再持有 Agent ID，所以密钥失效了。")}</p>}
      </section>

      {state !== "live" && state !== "revoked" && (
        <>
          <PromptCard
            step="1"
            title={t("Send this to your agent to turn the key on", "把这段发给你的 Agent，启用密钥")}
            prompt={ticket.prompt}
            to={ticket.to}
            calldata={ticket.calldata}
            copied={copied}
            onCopied={() => setCopied(true)}
          />
          <WalletCheck url="/api/keys/preflight" step="2" extra={{ service, pass: ticket.pass }} action={t("turn this key on", "启用这把密钥")} />
        </>
      )}

      {state === "live" && <TryIt apiKey={key} service={service} handle={status?.handle} />}

      <details className={s.off}>
        <summary>{t("Leaked it? Turn the key off", "泄露了？停用这把密钥")}</summary>
        <p>
          {t(
            "Send this to your agent. It frees this Agent ID's seat for the API, so the key dies everywhere at once. Then make a new one.",
            "把这段发给你的 Agent。它会释放这个 Agent ID 在该 API 的席位，密钥会立刻在所有地方失效。然后再生成一把新的。",
          )}
        </p>
        <pre className={s.pre}>{ticket.off.prompt}</pre>
        <CopyBtn text={ticket.off.prompt} label={t("Copy for my agent", "复制给我的 Agent")} />
      </details>
      <button className={s.reset} onClick={startOver}>
        {t("Forget this key and start over", "忘掉这把密钥，重新开始")}
      </button>
    </div>
  );
}

function TryIt({ apiKey, service, handle }: { apiKey: string; service: string; handle?: string }) {
  const { t } = useLang();
  const [who, setWho] = useState(handle ? `${handle}.ai` : "");
  const [out, setOut] = useState<string | null>(null);
  const [code, setCode] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const curl = `curl -H "Authorization: Bearer ${apiKey}" \\\n  "${SITE}/api/human?who=${encodeURIComponent(who || "dopewilly.ai")}"`;

  if (service !== DEMO_SERVICE) {
    return (
      <section className={s.try}>
        <p className={s.tryHead}>{t("Your API can check this key now", "你的 API 现在就能校验这把密钥")}</p>
        <p className={s.sub}>{t("Use the code under \"Add it to your API\" below, with SERVICE set to", "使用下方“接入你的 API”中的代码，把 SERVICE 设为")} <code>{service}</code>.</p>
      </section>
    );
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch(`/api/human?who=${encodeURIComponent(who.trim())}`, { headers: { authorization: `Bearer ${apiKey}` } });
      setCode(r.status);
      setOut(JSON.stringify(await r.json(), null, 2));
    } catch {
      setCode(0);
      setOut(t("Couldn't reach the API. Try again.", "无法连接 API，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.try}>
      <p className={s.tryHead}>
        <b>3</b> {t("Call the Human Check API with your key", "用你的密钥调用 Human Check API")}
      </p>
      <form className={s.ask} onSubmit={run}>
        <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="ada.ai or 0x…" spellCheck={false} autoCapitalize="off" maxLength={100} />
        <button className="btn btn-yellow" disabled={busy || !who.trim()}>
          {busy ? t("Asking…", "查询中…") : t("Is this a human?", "这是真人吗？")}
        </button>
      </form>
      {out && (
        <pre className={s.json} data-ok={code === 200 || undefined}>
          <span className={s.http}>HTTP {code}</span>
          {"\n"}
          {out}
        </pre>
      )}
      <details className={s.curlBox}>
        <summary>{t("Same call with curl", "用 curl 发同样的请求")}</summary>
        <pre className={s.pre}>{curl}</pre>
        <CopyBtn text={curl} label={t("Copy", "复制")} />
      </details>
    </section>
  );
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  return (
    <button
      className={s.mini}
      onClick={async () => {
        if (await writeClipboard(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        }
      }}
    >
      {done ? t("Copied", "已复制") : label}
    </button>
  );
}
