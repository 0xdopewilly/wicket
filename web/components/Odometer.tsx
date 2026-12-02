"use client";

import s from "./Odometer.module.css";

// Rolling digits: each digit is a 0–9 column that slides to its value. Commas group thousands.
export function Odometer({ value }: { value: number }) {
  const text = value.toLocaleString("en-US");
  return (
    <span className={s.odo} aria-label={text}>
      {text.split("").map((ch, n) =>
        /\d/.test(ch) ? (
          <span key={`${text.length}-${n}`} className={s.col} aria-hidden>
            <span className={s.track} style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>
              {"0123456789".split("").map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={`${text.length}-${n}`} aria-hidden>
            {ch}
          </span>
        ),
      )}
    </span>
  );
}
