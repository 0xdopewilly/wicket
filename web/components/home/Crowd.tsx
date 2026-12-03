"use client";

import { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n.tsx";
import s from "./Crowd.module.css";

// Olivia-style convergence: a crowd of accounts collapses into the one seat where the I sits.
const HANDLES = [
  "alpha_01", "alpha_02", "moon.fan", "airdrop9", "gm_gm", "raid_bot", "acct_17", "alpha_03",
  "wen.drop", "farm_44", "acct_18", "shill_x", "alpha_04", "vote_7", "farm_45", "gm_gm2",
  "acct_19", "moon.fan2", "raid_02", "alpha_05", "wen.drop2", "vote_8", "farm_46", "acct_20",
  "shill_y", "alpha_06", "gm_gm3", "raid_03", "farm_47", "acct_21", "vote_9", "alpha_07",
];

// Three rings around the empty centre (6, 10 and 14 accounts), positions rounded so the server
// and the browser render identical markup.
const RINGS = [
  { n: 6, rx: 21, ry: 21, off: 0.3 },
  { n: 10, rx: 34, ry: 33, off: 0 },
  { n: 14, rx: 46, ry: 45, off: 0.2 },
];
const SPOTS: [string, string, string][] = [];
{
  let k = 0;
  for (const r of RINGS) {
    for (let i = 0; i < r.n; i++) {
      const a = r.off + (i / r.n) * Math.PI * 2;
      SPOTS.push([HANDLES[k++], (50 + Math.cos(a) * r.rx).toFixed(2), (50 + Math.sin(a) * r.ry).toFixed(2)]);
    }
  }
}

export function Crowd() {
  const root = useRef<HTMLElement>(null);
  const { t } = useLang();

  useEffect(() => {
    let kill: (() => void) | undefined;
    let dead = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const el = root.current;
      if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const ctx = gsap.context(() => {
        const chips = gsap.utils.toArray<HTMLElement>(`.${s.chip}`);
        const target = el.querySelector<HTMLElement>(`.${s.seat}`)!;
        const tl = gsap.timeline({
          scrollTrigger: { trigger: el, start: "top top", end: "+=140%", pin: `.${s.stage}`, scrub: 0.6, invalidateOnRefresh: true },
        });
        tl.to(
          chips,
          {
            x: (_i, c: HTMLElement) => {
              const a = c.getBoundingClientRect();
              const b = target.getBoundingClientRect();
              return b.left + b.width / 2 - (a.left + a.width / 2);
            },
            y: (_i, c: HTMLElement) => {
              const a = c.getBoundingClientRect();
              const b = target.getBoundingClientRect();
              return b.top + b.height / 2 - (a.top + a.height / 2);
            },
            scale: 0.15,
            opacity: 0,
            ease: "power3.in",
            stagger: { each: 0.02, from: "random" },
          },
          0,
        )
          .fromTo(`.${s.after}`, { opacity: 0, y: 30 }, { opacity: 1, y: 0, ease: "expo.out", duration: 0.3 }, ">-0.1")
          .to(`.${s.before}`, { opacity: 0.25, duration: 0.3 }, "<");
      }, el);
      kill = () => ctx.revert();
    })();
    return () => {
      dead = true;
      kill?.();
    };
  }, []);

  return (
    <section ref={root} className={s.crowd}>
      <div className={s.stage}>
        <div className={`wrap ${s.grid}`}>
          <div className={s.text}>
            <h2 className={s.title}>
              <span className="rv">
                <span>{t("Captchas stop scripts.", "验证码只拦脚本，")}</span>
              </span>
              <span className="rv">
                <span className={s.dim}>{t("Not people with fifty accounts.", "拦不住五十个小号。")}</span>
              </span>
            </h2>
            <p className={`lede ${s.before}`}>
              {t(
                <>
                  Airdrop farms, vote stuffing, raids and sock puppets all need many accounts. A Binance Agent ID is one
                  per person and can&apos;t be sold or moved, so Wicket gives each one exactly <b>one seat per community</b>.
                </>,
                <>
                  撸毛工作室、刷票、刷屏和马甲号，靠的都是一堆账号。Binance Agent ID 每人只有一个，不能买卖、不能转让，所以 Wicket 让每个 Agent ID 在<b>每个社区只占一个席位</b>。
                </>,
              )}
            </p>
          </div>
          <div className={s.field} aria-hidden>
            {SPOTS.map(([h, x, y]) => (
              <span key={h} className={s.chip} style={{ left: `${x}%`, top: `${y}%` }}>
                <i />@{h}
              </span>
            ))}
            <div className={s.center}>
              <span className={`islot ${s.seat}`} data-i="crowd" />
              <p className={s.after}>
                {t(
                  <>
                    <b>30 accounts.</b> One human. One seat.
                  </>,
                  <>
                    <b>30 个账号。</b>一个真人，一个席位。
                  </>,
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
