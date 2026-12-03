"use client";

import { useEffect, useRef, useState } from "react";
import { SITE, short } from "@/lib/site.ts";
import { useLang } from "@/lib/i18n.tsx";
import s from "./Rail.module.css";

// Vølg-style step rail: the section pins, the I rides a horizontal rail through five stops and
// changes at each (struck through while muted, spinning while the agent works, seated at the end).

const STEPS = [
  {
    key: "Join",
    state: "muted",
    title: "Someone new arrives",
    body: "Wicket mutes them in Telegram, or keeps your channels behind a role on Discord, and offers one button: Verify with Agent ID.",
    zh: ["加入", "新成员进群", "Wicket 在 Telegram 里先将其禁言，或在 Discord 用身份组把频道挡在后面，只给一个按钮：用 Agent ID 验证。"],
  },
  {
    key: "Ticket",
    state: "muted",
    title: "A ticket for their agent",
    body: "Wicket privately sends an instruction: one contract call on BNB Chain, value 0. It carries two scrambled tags, never their account name.",
    zh: ["入场券", "给 Agent 的入场券", "Wicket 私信发出一条指令：BNB Chain 上的一次合约调用，金额为 0。里面只有两个加密标签，绝不含账号名。"],
  },
  {
    key: "Agent",
    state: "agent",
    title: "Their agent does the rest",
    body: "Binance AI Pro, or any agent with the Agentic Wallet skill, previews the call. They confirm, and their own Agentic Wallet sends it.",
    zh: ["Agent", "剩下的交给 Agent", "Binance AI Pro，或任何装了 Agentic Wallet Skill 的 Agent，先预览这次调用。本人确认后，由自己的 Agentic Wallet 发出。"],
  },
  {
    key: "Seat",
    state: "seat",
    title: "The contract checks the human",
    body: "It only seats a wallet holding an Agent ID whose name resolves back to it, and only one seat per Agent ID in each community.",
    zh: ["席位", "合约核验真人", "只有持有 Agent ID、且名字能解析回自己的钱包才能入座；每个 Agent ID 在每个社区只有一个席位。"],
  },
  {
    key: "In",
    state: "in",
    title: "They're in",
    body: "They tap Check my seat. Wicket reads BNB Chain and unmutes them, or gives them the Wicket Verified role. About one cent of gas, once.",
    zh: ["进群", "验证完成", "点一下“检查我的席位”。Wicket 读取 BNB Chain 后解除禁言，或授予 Wicket Verified 身份组。Gas 费约一美分，只需一次。"],
  },
] as const;

export function Rail() {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const { t, zh } = useLang();

  useEffect(() => {
    let kill: (() => void) | undefined;
    let dead = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const el = root.current;
      if (!el) return;
      const last = STEPS.length - 1;
      const ctx = gsap.context(() => {
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        ScrollTrigger.create({
          trigger: el,
          start: "top top",
          end: `+=${STEPS.length * (reduce ? 40 : 70)}%`,
          pin: `.${s.pin}`,
          scrub: true,
          snap: reduce ? undefined : { snapTo: 1 / last, duration: { min: 0.2, max: 0.6 }, ease: "power2.inOut", delay: 0.05 },
          onUpdate: (st) => {
            const p = st.progress;
            el.style.setProperty("--p", p.toFixed(4));
            setStep(Math.min(last, Math.round(p * last)));
          },
        });
      }, el);
      kill = () => ctx.revert();
    })();
    return () => {
      dead = true;
      kill?.();
    };
  }, []);

  return (
    <section ref={root} id="how" className={s.rail}>
      <div className={s.pin}>
        <div className={`wrap ${s.top}`}>
          <h2 className={s.title}>{t("How it works", "工作原理")}</h2>
          <p className={s.count}>
            <b>{String(step + 1).padStart(2, "0")}</b> / {String(STEPS.length).padStart(2, "0")}
          </p>
        </div>

        <div className={`wrap ${s.body}`}>
          <div className={s.copy}>
            {STEPS.map((st, n) => (
              <div key={st.key} className={s.step} data-on={n === step || undefined} aria-hidden={n !== step}>
                <h3>{zh ? st.zh[1] : st.title}</h3>
                <p>{zh ? st.zh[2] : st.body}</p>
              </div>
            ))}
          </div>
          <div className={s.panels}>
            {STEPS.map((st, n) => (
              <div key={st.key} className={s.panel} data-on={n === step || undefined} aria-hidden={n !== step}>
                <Panel n={n} />
              </div>
            ))}
          </div>
        </div>

        <div className={`wrap ${s.track}`}>
          <div className={s.line}>
            <i className={s.fill} />
            {STEPS.map((st, n) => (
              <button
                key={st.key}
                className={s.stop}
                data-on={n <= step || undefined}
                style={{ left: `${(n / (STEPS.length - 1)) * 100}%` }}
                onClick={() => {
                  const el = root.current;
                  const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number) => void } }).__lenis;
                  if (!el) return;
                  const top = el.getBoundingClientRect().top + scrollY;
                  const span = (el.offsetHeight - innerHeight) * (n / (STEPS.length - 1));
                  if (lenis) lenis.scrollTo(top + span);
                  else scrollTo({ top: top + span, behavior: "smooth" });
                }}
              >
                <span>{zh ? st.zh[0] : st.key}</span>
              </button>
            ))}
            <span className={`islot ${s.cursor}`} data-i="rail" data-i-state={STEPS[step].state} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Panel({ n }: { n: number }) {
  const { t } = useLang();
  if (n === 0)
    return (
      <div className={s.chat}>
        <div className={s.chatHead}>
          <i /> Wicket Lounge <span>· {t("214 members", "214 位成员")}</span>
        </div>
        <p className={s.sys}>{t("Ada joined the group", "Ada 加入了群组")}</p>
        <div className={s.msg}>
          <b>Wicket</b>
          {/* the bot's own words stay in English: that's what the real bot sends */}
          <p lang="en">
            Welcome, Ada. This group only admits unique humans. Verify with your Binance Agent ID: your agent sends one transaction, then you
            are in.
          </p>
          <span className={s.tgBtn} lang="en">
            Verify with Agent ID
          </span>
        </div>
        <p className={s.mute}>{t("Ada can't send messages yet", "Ada 暂时无法发言")}</p>
      </div>
    );
  if (n === 1)
    return (
      <div className={s.dm}>
        <div className={s.chatHead}>
          <i /> Wicket <span>· {t("private", "私信")}</span>
        </div>
        <p lang="en">
          <b>Verify for Wicket Lounge.</b> Send this to your agent:
        </p>
        <pre className={s.code}>
          {`Use my Binance Agentic Wallet to call a contract
on BNB Chain (binanceChainId 56).
to: ${SITE.contract}
value: 0
inputData: 0x88565243a41f…e09c`}
        </pre>
        <span className={s.tgBtn} lang="en">
          Check my seat
        </span>
      </div>
    );
  if (n === 2)
    return (
      <div className={s.preview}>
        <p className={s.pvTitle}>{t("Preview", "预览")} · BNB Chain</p>
        <dl>
          <div>
            <dt>{t("Action", "操作")}</dt>
            <dd>{t("Contract interaction", "合约交互")} · enter</dd>
          </div>
          <div>
            <dt>{t("To", "目标")}</dt>
            <dd>{short(SITE.contract)} · Wicket</dd>
          </div>
          <div>
            <dt>{t("Value", "金额")}</dt>
            <dd>0 BNB</dd>
          </div>
          <div>
            <dt>{t("Simulation", "模拟执行")}</dt>
            <dd className={s.ok}>{t("Passed · no balance changes", "通过 · 余额无变化")}</dd>
          </div>
          <div>
            <dt>{t("Approvals", "授权")}</dt>
            <dd className={s.ok}>{t("None", "无")}</dd>
          </div>
        </dl>
        <div className={s.pvBtns}>
          <span>{t("Cancel", "取消")}</span>
          <span className={s.confirm}>{t("Confirm", "确认")}</span>
        </div>
      </div>
    );
  if (n === 3)
    return (
      <div className={s.console}>
        <p className={s.cHead}>
          <span>enter(room, pass)</span>
          <span className={s.tag}>{t("Seated", "已入座")}</span>
        </p>
        {[
          ["Agent ID", "Agent ID", "balanceOf(sender) > 0", "balanceOf(sender) > 0"],
          ["Name resolves", "名字可解析", "ownerOfHandle(handleOf(sender)) = sender", "ownerOfHandle(handleOf(sender)) = sender"],
          ["One per human", "一人一席", "no seat for this Agent ID here", "该 Agent ID 在此尚无席位"],
          ["One per account", "一号一席", "this pass has no live holder", "该通行码当前无人持有"],
        ].map(([k, kz, v, vz], i) => (
          <p key={k} className={s.check} style={{ transitionDelay: `${0.15 + i * 0.12}s` }}>
            <span>→ {t(k, kz)}</span>
            <code>{t(v, vz)}</code>
            <em>✓ {t("passed", "通过")}</em>
          </p>
        ))}
        <p className={s.cFoot}>{t("Seated in one block on BNB Chain", "在 BNB Chain 上一个区块内完成入座")}</p>
      </div>
    );
  return (
    <div className={s.done}>
      <div className={s.msg}>
        <b>Wicket</b>
        <p lang="en">Ada is verified: a unique human with an Agent ID.</p>
      </div>
      <div className={s.discord}>
        <span className={s.avatar} />
        <div>
          <b>Ada</b>
          <span className={s.role}>
            <i /> Wicket Verified
          </span>
        </div>
      </div>
    </div>
  );
}
