"use client";

import { useState } from "react";
import sec from "./Section.module.css";
import s from "./Depth.module.css";

// Mintage's "read as lawyer / read as engineer": the same five rows, in plain words or as code.
const ROWS = [
  {
    prop: "One per person",
    plain: "One seat per Agent ID in each community, so one account per human.",
    code: "AlreadySeated(pass): passOf[room][sender] != 0",
  },
  {
    prop: "Can't be transferred",
    plain: "A verified seat can't be bought, sold or rented out.",
    code: "Agent ID is a non-transferable ERC-721 on BNB Chain",
  },
  {
    prop: "Lives on BNB Chain",
    plain: "Checked when the seat is taken and again every time Wicket looks.",
    code: "isAgent(w): balanceOf(w) > 0 && ownerOfHandle(handleOf(w)) == w",
  },
  {
    prop: "Belongs to an Agentic Wallet",
    plain: "The member's own agent verifies them. Nobody connects a wallet to a website.",
    code: "baw contract-call preview → user confirms → execute",
  },
  {
    prop: "Composable",
    plain: "Any contract can limit an airdrop, allowlist or vote to a community's verified humans.",
    code: "isMember(room, wallet) → bool",
  },
];

export function Depth() {
  const [mode, setMode] = useState<"plain" | "code">("plain");
  return (
    <section className={sec.section} id="agent-id-depth">
      <div className="wrap">
        <div className={sec.head}>
          <h2 className="kicker">
            <span className="islot" data-i="depth" />
            <span>
              <span className="rv">
                <span>Built on what an</span>
              </span>
              <span className="rv">
                <span>Agent ID really is.</span>
              </span>
            </span>
          </h2>
        </div>
        <div className={s.switch} role="tablist" aria-label="Read as">
          <span className={s.knob} data-code={mode === "code" || undefined} />
          <button role="tab" aria-selected={mode === "plain"} onClick={() => setMode("plain")}>
            Plain words
          </button>
          <button role="tab" aria-selected={mode === "code"} onClick={() => setMode("code")}>
            Contract
          </button>
        </div>
        <div className={s.table}>
          {ROWS.map((r) => (
            <div key={r.prop} className={s.row} data-up>
              <h3>{r.prop}</h3>
              <div className={s.cell}>
                <p data-on={mode === "plain" || undefined}>{r.plain}</p>
                <code data-on={mode === "code" || undefined}>{r.code}</code>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
