"use client";

import { useState } from "react";
import sec from "./Section.module.css";
import { useLang } from "@/lib/i18n.tsx";
import s from "./Depth.module.css";

// Mintage's "read as lawyer / read as engineer": the same five rows, in plain words or as code.
const ROWS = [
  {
    prop: "One per person",
    plain: "One seat per Agent ID in each community, so one account per human.",
    code: "AlreadySeated(pass): passOf[room][sender] != 0",
    zh: ["一人一席", "每个 Agent ID 在每个社区只有一个席位，所以一人一号。"],
  },
  {
    prop: "Can't be transferred",
    plain: "A verified seat can't be bought, sold or rented out.",
    code: "Agent ID is a non-transferable ERC-721 on BNB Chain",
    zh: ["不可转让", "验证过的席位，不能买、不能卖、也不能出租。"],
  },
  {
    prop: "Lives on BNB Chain",
    plain: "Checked when the seat is taken and again every time Wicket looks.",
    code: "isAgent(w): balanceOf(w) > 0 && ownerOfHandle(handleOf(w)) == w",
    zh: ["存在于 BNB Chain", "入座时核验一次，之后 Wicket 每次查看都会再核验。"],
  },
  {
    prop: "Belongs to an Agentic Wallet",
    plain: "The member's own agent verifies them. Nobody connects a wallet to a website.",
    code: "baw contract-call preview → user confirms → execute",
    zh: ["属于 Agentic Wallet", "由成员自己的 Agent 完成验证。没有人需要把钱包连接到网站。"],
  },
  {
    prop: "Composable",
    plain: "Any contract can limit an airdrop, allowlist or vote to a community's verified humans.",
    code: "isMember(room, wallet) → bool",
    zh: ["可组合", "任何合约都能把空投、白名单或投票限定给某个社区里验证过的真人。"],
  },
];

export function Depth() {
  const [mode, setMode] = useState<"plain" | "code">("plain");
  const { t, zh } = useLang();
  return (
    <section className={sec.section} id="agent-id-depth">
      <div className="wrap">
        <div className={sec.head}>
          <h2 className="kicker">
            <span className="islot" data-i="depth" />
            <span>
              <span className="rv">
                <span>{t("Built on what an", "Agent ID 的本质，")}</span>
              </span>
              <span className="rv">
                <span>{t("Agent ID really is.", "撑起了 Wicket。")}</span>
              </span>
            </span>
          </h2>
        </div>
        <div className={s.switch} role="tablist" aria-label={t("Read as", "阅读方式")}>
          <span className={s.knob} data-code={mode === "code" || undefined} />
          <button role="tab" aria-selected={mode === "plain"} onClick={() => setMode("plain")}>
            {t("Plain words", "大白话")}
          </button>
          <button role="tab" aria-selected={mode === "code"} onClick={() => setMode("code")}>
            {t("Contract", "合约")}
          </button>
        </div>
        <div className={s.table}>
          {ROWS.map((r) => (
            <div key={r.prop} className={s.row} data-up>
              <h3>{zh ? r.zh[0] : r.prop}</h3>
              <div className={s.cell}>
                <p data-on={mode === "plain" || undefined}>{zh ? r.zh[1] : r.plain}</p>
                <code data-on={mode === "code" || undefined}>{r.code}</code>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
