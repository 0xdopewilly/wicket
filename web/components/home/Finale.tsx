"use client";

import { useEffect, useRef } from "react";
import { SITE } from "@/lib/site.ts";
import s from "./Finale.module.css";

// The I comes home: it drops into the gap in the wordmark, the page floods yellow from that spot
// (Swift's glyph-to-flood), and the name is complete.
export function Finale() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    let kill: (() => void) | undefined;
    let dead = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const el = root.current;
      if (!el) return;
      const html = document.documentElement;
      const ctx = gsap.context(() => {
        const slot = el.querySelector<HTMLElement>(`.${s.slot}`)!;
        const pin = el.querySelector<HTMLElement>(`.${s.pin}`)!;
        const origin = () => {
          const a = slot.getBoundingClientRect();
          const b = pin.getBoundingClientRect();
          return `${a.left + a.width / 2 - b.left}px ${a.top + a.height / 2 - b.top}px`;
        };
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: "+=120%",
            pin: pin,
            scrub: 0.5,
            invalidateOnRefresh: true,
            onUpdate: (st) => {
              const on = st.progress > 0.32 ? "1" : "0";
              if (html.dataset.flood !== on) html.dataset.flood = on;
            },
            onLeaveBack: () => (html.dataset.flood = "0"),
          },
        });
        tl.fromTo(
          `.${s.flood}`,
          { clipPath: () => `circle(0px at ${origin()})` },
          { clipPath: () => `circle(150vmax at ${origin()})`, ease: "power2.in", duration: 0.6 },
          0.3,
        ).fromTo(`.${s.after} > *`, { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, ease: "expo.out", duration: 0.3 }, 0.75);
      }, el);
      kill = () => {
        ctx.revert();
        html.dataset.flood = "0";
      };
    })();
    return () => {
      dead = true;
      kill?.();
    };
  }, []);

  return (
    <section ref={root} id="add" className={s.finale}>
      <div className={s.pin}>
        <div className={s.flood} />
        <div className={`wrap ${s.inner}`}>
          <p className={s.word} aria-label="Wicket">
            <span>W</span>
            <span className={`islot ${s.slot}`} data-i="finale" />
            <span>CKET</span>
          </p>
          <div className={s.after}>
            <h2>Every seat, one human.</h2>
            <p>Add Wicket to your community. Free for groups and servers; members pay about one cent of gas, once.</p>
            <div className={s.ctas}>
              <a className="btn btn-ink" href={SITE.telegramAdd} target="_blank" rel="noreferrer">
                Add to Telegram <span className="arr">↗</span>
              </a>
              <a className="btn btn-ink" href={SITE.discordAdd} target="_blank" rel="noreferrer">
                Add to Discord <span className="arr">↗</span>
              </a>
              <a className={s.docs} href="/docs">
                Read the docs →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
