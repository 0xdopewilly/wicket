"use client";

import { useEffect, useRef, useState } from "react";
import s from "./Figures.module.css";

// Four numbers that sum up the product, set huge. Each digit is a reel that spins up when the
// row scrolls into view and settles on its value; hovering a cell floods it yellow.

const FIGS = [
  {
    pre: "",
    n: "1",
    suf: "",
    label: "seat per Agent ID",
    sub: "in each community. A second account needs a second human.",
  },
  {
    pre: "",
    n: "0",
    suf: "",
    label: "wallet connections",
    sub: "No QR codes, pairing codes, seed phrases or keys. The member's own agent sends the call.",
  },
  {
    pre: "~",
    n: "1",
    suf: "¢",
    label: "to verify, once",
    sub: "BNB gas for one contract call of about 194k gas, paid by the member's agent.",
  },
  {
    pre: "",
    n: "15",
    suf: "",
    label: "minutes, at most, until a moved seat loses access",
    sub: "Discord takes the role back on the next sweep. Telegram mutes the old account the next time it speaks.",
  },
] as const;

export function Figures() {
  const root = useRef<HTMLElement>(null);
  const [go, setGo] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setGo(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={root}
      className={s.figs}
      data-go={go || undefined}
      aria-label="Wicket in numbers"
    >
      <div className="wrap">
        <div className={s.grid}>
          {FIGS.map((f, i) => (
            <div
              key={f.label}
              className={s.cell}
              style={{ ["--d" as string]: `${i * 0.12}s` }}
            >
              <p className={s.num} aria-label={`${f.pre}${f.n}${f.suf}`}>
                {f.pre && <span className={s.affix}>{f.pre}</span>}
                {f.n.split("").map((c, k) => (
                  <Reel key={k} digit={Number(c)} spins={2 + i + k} />
                ))}
                {f.suf && <span className={s.affix}>{f.suf}</span>}
              </p>
              <p className={s.label}>{f.label}</p>
              <p className={s.sub}>{f.sub}</p>
              <span className={s.idx}>0{i + 1}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Reel({ digit, spins }: { digit: number; spins: number }) {
  // A column of digits; the landing position is spins full turns plus the digit.
  const cells = Array.from(
    { length: spins * 10 + digit + 1 },
    (_, n) => n % 10,
  );
  return (
    <span
      className={s.reel}
      aria-hidden
      style={{ ["--to" as string]: cells.length - 1 }}
    >
      <span className={s.strip}>
        {cells.map((c, n) => (
          <span key={n}>{c}</span>
        ))}
      </span>
    </span>
  );
}
