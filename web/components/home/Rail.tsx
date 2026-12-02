"use client";

import { useEffect, useRef, useState } from "react";
import { SITE, short } from "@/lib/site.ts";
import s from "./Rail.module.css";

// Vølg-style step rail: the section pins, the I rides a horizontal rail through five stops and
// changes at each (struck through while muted, spinning while the agent works, seated at the end).

const STEPS = [
  {
    key: "Join",
    state: "muted",
    title: "Someone new arrives",
    body: "Wicket mutes them in Telegram, or keeps your channels behind a role on Discord, and offers one button: Verify with Agent ID.",
  },
  {
    key: "Ticket",
    state: "muted",
    title: "A ticket for their agent",
    body: "Wicket privately sends an instruction: one contract call on BNB Chain, value 0. It carries two scrambled tags, never their account name.",
  },
  {
    key: "Agent",
    state: "agent",
    title: "Their agent does the rest",
    body: "Binance AI Pro, or any agent with the Agentic Wallet skill, previews the call. They confirm, and their own Agentic Wallet sends it.",
  },
  {
    key: "Seat",
    state: "seat",
    title: "The contract checks the human",
    body: "It only seats a wallet holding an Agent ID whose name resolves back to it, and only one seat per Agent ID in each community.",
  },
  {
    key: "In",
    state: "in",
    title: "They're in",
    body: "They tap Check my seat. Wicket reads BNB Chain and unmutes them, or gives them the Wicket Verified role. About one cent of gas, once.",
  },
] as const;

export function Rail() {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);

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
          <h2 className={s.title}>How it works</h2>
          <p className={s.count}>
            <b>{String(step + 1).padStart(2, "0")}</b> / {String(STEPS.length).padStart(2, "0")}
          </p>
        </div>

        <div className={`wrap ${s.body}`}>
          <div className={s.copy}>
            {STEPS.map((st, n) => (
              <div key={st.key} className={s.step} data-on={n === step || undefined} aria-hidden={n !== step}>
                <h3>{st.title}</h3>
                <p>{st.body}</p>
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
                <span>{st.key}</span>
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
  if (n === 0)
    return (
      <div className={s.chat}>
        <div className={s.chatHead}>
          <i /> Wicket Lounge <span>· 214 members</span>
        </div>
        <p className={s.sys}>Ada joined the group</p>
        <div className={s.msg}>
          <b>Wicket</b>
          <p>Welcome, Ada. This group only admits unique humans. Verify with your Binance Agent ID: your agent sends one transaction, then you are in.</p>
          <span className={s.tgBtn}>Verify with Agent ID</span>
        </div>
        <p className={s.mute}>Ada can&apos;t send messages yet</p>
      </div>
    );
  if (n === 1)
    return (
      <div className={s.dm}>
        <div className={s.chatHead}>
          <i /> Wicket <span>· private</span>
        </div>
        <p>
          <b>Verify for Wicket Lounge.</b> Send this to your agent:
        </p>
        <pre className={s.code}>
          {`Use my Binance Agentic Wallet to call a contract
on BNB Chain (binanceChainId 56).
to: ${SITE.contract}
value: 0
inputData: 0x88565243a41f…e09c`}
        </pre>
        <span className={s.tgBtn}>Check my seat</span>
      </div>
    );
  if (n === 2)
    return (
      <div className={s.preview}>
        <p className={s.pvTitle}>Preview · BNB Chain</p>
        <dl>
          <div>
            <dt>Action</dt>
            <dd>Contract interaction · enter</dd>
          </div>
          <div>
            <dt>To</dt>
            <dd>{short(SITE.contract)} · Wicket</dd>
          </div>
          <div>
            <dt>Value</dt>
            <dd>0 BNB</dd>
          </div>
          <div>
            <dt>Simulation</dt>
            <dd className={s.ok}>Passed · no balance changes</dd>
          </div>
          <div>
            <dt>Approvals</dt>
            <dd className={s.ok}>None</dd>
          </div>
        </dl>
        <div className={s.pvBtns}>
          <span>Cancel</span>
          <span className={s.confirm}>Confirm</span>
        </div>
      </div>
    );
  if (n === 3)
    return (
      <div className={s.console}>
        <p className={s.cHead}>
          <span>enter(room, pass)</span>
          <span className={s.tag}>Seated</span>
        </p>
        {[
          ["Agent ID", "balanceOf(sender) > 0"],
          ["Name resolves", "ownerOfHandle(handleOf(sender)) = sender"],
          ["One per human", "no seat for this Agent ID here"],
          ["One per account", "this pass has no live holder"],
        ].map(([k, v], i) => (
          <p key={k} className={s.check} style={{ transitionDelay: `${0.15 + i * 0.12}s` }}>
            <span>→ {k}</span>
            <code>{v}</code>
            <em>✓ passed</em>
          </p>
        ))}
        <p className={s.cFoot}>Seated in one block on BNB Chain</p>
      </div>
    );
  return (
    <div className={s.done}>
      <div className={s.msg}>
        <b>Wicket</b>
        <p>Ada is verified: a unique human with an Agent ID.</p>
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
