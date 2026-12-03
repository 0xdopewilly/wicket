"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ListView } from "@/lib/wicket/list-types.ts";
import { SITE, short } from "@/lib/site.ts";
import { useLang } from "@/lib/i18n.tsx";
import { Odometer } from "../Odometer.tsx";
import h from "./Section.module.css";
import s from "./ListsTeaser.module.css";

// Lists on the home page: what they are, and a real one running live (the founding list), not a
// picture of one.

export function ListsTeaser() {
  const [v, setV] = useState<ListView | null>(null);
  const { t, zh } = useLang();

  useEffect(() => {
    if (!SITE.foundingList) return;
    let alive = true;
    const pull = async () => {
      try {
        const r = await fetch(`/api/lists/${SITE.foundingList}`);
        if (r.ok && alive) setV((await r.json()) as ListView);
      } catch {}
    };
    pull();
    const t = setInterval(pull, 20_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const seats = v?.seats ?? 0;
  const names = (v?.entries ?? []).filter((e) => e.valid).slice(0, 5);

  return (
    <section id="lists" className={h.section}>
      <div className={`wrap ${s.grid}`}>
        <div className={s.copy}>
          <h2 className="kicker" data-up>
            <span className="islot" data-i="lists-home" />
            <span>{t<React.ReactNode>(
                "No bot? Use a list.",
                <>
                  没有机器人？
                  <br />
                  用名单。
                </>,
              )}</span>
          </h2>
          <p className="lede" data-up>
            {t(
              <>
                Giveaways on X, WhatsApp communities, allowlists. Make a <b>Wicket List</b>, share the link anywhere, and each person&apos;s
                agent enters once with their Agent ID. Close it and Wicket draws winners from a block hash nobody could know in advance.
              </>,
              <>
                X 上的抽奖、WhatsApp 社群、白名单都适用。创建一份 <b>Wicket 名单</b>，把链接发到任何地方，每个人的 Agent 凭 Agent ID 只能报名一次。截止后，Wicket 用一个谁也无法提前知道的区块哈希抽出中奖者。
              </>,
            )}
          </p>
          <div className={s.ctas} data-up>
            <Link className="btn btn-yellow" href="/lists">
              {t("Make a list", "创建名单")} <span className="arr">→</span>
            </Link>
            {SITE.foundingList && (
              <Link className="btn btn-line" href={`/l/${SITE.foundingList}`}>
                {t("Join the founding list", "加入创始名单")} <span className="arr">→</span>
              </Link>
            )}
          </div>
        </div>

        {SITE.foundingList && (
          <Link href={`/l/${SITE.foundingList}`} className={s.live} data-up>
            <span className={s.liveTop}>
              <i /> {t("Live list", "实时名单")}
            </span>
            <span className={s.liveTitle}>{v?.meta.title ?? "Wicket founding humans"}</span>
            <span className={s.liveCount}>
              <b>
                <Odometer value={seats} />
              </b>
              <span>{zh ? "位真人，每人一个 Agent ID" : `${seats === 1 ? "human" : "humans"}, one Agent ID each`}</span>
            </span>
            <span className={s.strip} aria-hidden>
              {Array.from({ length: Math.min(seats, 14) }, (_, n) => (
                <i key={n} style={{ ["--n" as string]: n }} />
              ))}
              <i className={s.ghost} />
            </span>
            <span className={s.names}>
              {names.map((e) => (
                <span key={e.pass}>{e.name ? `${e.name}.ai` : short(e.holder)}</span>
              ))}
              {names.length === 0 && <span className={s.wait}>{t("Be the first", "来做第一个")}</span>}
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
