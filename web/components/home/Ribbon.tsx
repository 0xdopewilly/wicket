"use client";

import { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n.tsx";
import s from "./Ribbon.module.css";

// Two caution tapes crossing the page. They crawl on their own and race with the reader's
// scroll: scrolling down pushes them one way, scrolling up throws them back.

type Words = { front: string[]; back: string[]; label: string };
type Props = Words & { strike?: boolean; zh?: Words };

export function Ribbon({ strike, zh, ...en }: Props) {
  const { t } = useLang();
  const { front, back, label } = zh ? t<Words>(en, zh) : en;
  const root = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const ta = a.current;
    const tb = b.current;
    if (!el || !ta || !tb) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let on = false;
    let x = 0;
    let dir = 1;
    let boost = 0;
    let last = performance.now();
    let lastY = scrollY;
    const half = (t: HTMLElement) => t.scrollWidth / 2;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const lenis = (window as unknown as { __lenis?: { velocity: number } }).__lenis;
      const v = lenis ? lenis.velocity : (scrollY - lastY) / Math.max(dt, 0.001) / 60;
      lastY = scrollY;
      if (Math.abs(v) > 0.4) dir = v > 0 ? 1 : -1;
      boost += (Math.min(28, Math.abs(v)) - boost) * Math.min(1, dt * 6);
      x += dt * (46 + boost * 26) * dir;
      const wa = half(ta);
      const wb = half(tb);
      ta.style.transform = `translate3d(${-mod(x, wa)}px,0,0)`;
      tb.style.transform = `translate3d(${mod(x * 0.8, wb) - wb}px,0,0)`;
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) {
        on = true;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!e.isIntersecting && on) {
        on = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={root} className={s.ribbon} role="img" aria-label={label}>
      <div className={`${s.tape} ${s.back}`} data-strike={strike || undefined} aria-hidden>
        <div ref={b} className={s.track}>
          <Run words={back} />
          <Run words={back} />
        </div>
      </div>
      <div className={`${s.tape} ${s.front}`} aria-hidden>
        <div ref={a} className={s.track}>
          <Run words={front} />
          <Run words={front} />
        </div>
      </div>
    </div>
  );
}

function Run({ words }: { words: string[] }) {
  // Repeat enough times that half the track is always wider than a large screen.
  const reps = Math.max(2, Math.ceil(12 / words.length));
  return (
    <span className={s.run}>
      {Array.from({ length: reps }, (_, r) =>
        words.map((w, n) => (
          <span key={`${r}-${n}`} className={s.item}>
            {w}
            <i className={s.bar} />
          </span>
        )),
      )}
    </span>
  );
}

function mod(n: number, m: number) {
  return m ? ((n % m) + m) % m : 0;
}
