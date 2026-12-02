"use client";

import { useEffect, useState } from "react";
import { SITE, short } from "@/lib/site.ts";
import { Odometer } from "../Odometer.tsx";
import s from "./StatusBar.module.css";

type Live = { humans: number; seats: number; block: number } | null;

// Public BNB Chain endpoints, tried in turn; the one that answered last goes first next time.
const RPCS = ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org", "https://bsc-dataseed1.defibit.io"];
let lead = 0;

async function blockNumber(): Promise<number | null> {
  for (let n = 0; n < RPCS.length; n++) {
    const i = (lead + n) % RPCS.length;
    try {
      const r = await fetch(RPCS[i], {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
      });
      if (!r.ok) continue;
      const j = (await r.json()) as { result?: string };
      if (j.result) {
        lead = i;
        return parseInt(j.result, 16);
      }
    } catch {}
  }
  return null;
}

// Mintage-style live strip: the block height of BNB Chain ticking, and the guest list's counts.
export function StatusBar({ initial }: { initial: Live }) {
  const [block, setBlock] = useState(initial?.block ?? 0);
  const [humans, setHumans] = useState(initial?.humans ?? null);

  useEffect(() => {
    let alive = true;
    const pull = async () => {
      const b = await blockNumber();
      if (alive && b) setBlock(b);
    };
    const pullState = async () => {
      try {
        const j = (await (await fetch("/state.json")).json()) as { humans: number | null };
        if (alive && j.humans !== null) setHumans(j.humans);
      } catch {}
    };
    pull();
    const a = setInterval(pull, 3000);
    const b = setInterval(pullState, 30000);
    return () => {
      alive = false;
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  return (
    <div className={s.bar}>
      <div className={`wrap ${s.inner}`}>
        <span className={s.item}>
          <i className={s.dot} /> BNB Chain
        </span>
        <span className={s.item}>
          Block <Odometer value={block} />
        </span>
        <span className={s.item}>
          <Odometer value={humans ?? 0} /> {humans === 1 ? "human" : "humans"} seated
        </span>
        <a className={`${s.item} ${s.link}`} href={SITE.bscscan} target="_blank" rel="noreferrer">
          Contract {short(SITE.contract)} · verified ↗
        </a>
      </div>
    </div>
  );
}
