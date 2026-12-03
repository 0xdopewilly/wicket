"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n.tsx";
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
    zh: ["每个 Agent ID 的席位数", "在每个社区都是如此。想要第二个账号，就得有第二个真人。"],
  },
  {
    pre: "",
    n: "0",
    suf: "",
    label: "wallet connections",
    sub: "No QR codes, pairing codes, seed phrases or keys. The member's own agent sends the call.",
    zh: ["次钱包连接", "不扫码，不输配对码，不碰助记词和私钥。调用由成员自己的 Agent 发出。"],
  },
  {
    pre: "~",
    n: "1",
    suf: "¢",
    label: "to verify, once",
    sub: "BNB gas for one contract call of about 194k gas, paid by the member's agent.",
    zh: ["验证一次的成本", "一次合约调用约 19.4 万 Gas，以 BNB 支付，由成员的 Agent 付。"],
  },
  {
    pre: "",
    n: "15",
    suf: "",
    label: "minutes, at most, until a moved seat loses access",
    sub: "Discord takes the role back on the next sweep. Telegram mutes the old account the next time it speaks.",
    zh: ["分钟内，转走的席位失去权限", "Discord 在下一次巡检时收回身份组；Telegram 在旧账号下次发言时将其禁言。"],
  },
] as const;

export function Figures() {
  const root = useRef<HTMLElement>(null);
  const [go, setGo] = useState(false);
  const { t, zh } = useLang();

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
      aria-label={t("Wicket in numbers", "Wicket 数据一览")}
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
              <p className={s.label}>{zh ? f.zh[0] : f.label}</p>
              <p className={s.sub}>{zh ? f.zh[1] : f.sub}</p>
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
