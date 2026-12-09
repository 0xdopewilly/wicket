import type { Metadata } from "next";
import { MintCard } from "@/components/humans/MintCard.tsx";
import { Snippet } from "@/components/keys/Snippet.tsx";
import { Footer } from "@/components/Footer.tsx";
import { SITE, short, OG_IMAGE } from "@/lib/site.ts";
import { FOUNDING_HUMANS, GATED_SNIPPET, MINT_CALLDATA, MINT_PROMPT, previewSvg, readHumans, svgDataUri, type Human } from "@/lib/wicket/humans.ts";
import { T } from "@/lib/i18n.tsx";
import s from "./humans.module.css";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Founding Humans · Wicket",
  description:
    "A soulbound badge for the people on the Wicket founding list, one per human, gated on BNB Chain by the Wicket contract. And WicketGated: humans-only for any contract in one line.",
  openGraph: {
    images: [OG_IMAGE],
    title: "Wicket Founding Humans",
    description: "One soulbound badge per human, gated on-chain by Wicket. Make any contract humans-only in one line.",
    url: "https://getwicket.vercel.app/humans",
  },
};

const MODS = [
  {
    k: "onlyHuman",
    d: "The caller holds a working Binance Agent ID, checked live on every call.",
    zd: "调用者持有有效的 Binance Agent ID，每次调用都实时检查。",
  },
  {
    k: "onlyMemberOf(room)",
    d: "The caller is a verified member of a Wicket room: a Telegram group, a Discord server, a Wicket List or an API's key room.",
    zd: "调用者是某个 Wicket 房间的已验证成员：Telegram 群、Discord 服务器、Wicket 名单或某个 API 的密钥房间。",
  },
  {
    k: "oncePerHuman(action)",
    d: "The caller can do it once. An Agent ID lives in one wallet and can't move, so once per wallet is once per human.",
    zd: "每个调用者只能做一次。Agent ID 固定在一个钱包里且无法转移，所以每个钱包一次就是每个真人一次。",
  },
] as const;

export default async function HumansPage() {
  const data = await readHumans().catch(() => null);
  const listUrl = `/l/${SITE.foundingList}`;

  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <div className={s.copy}>
          <p className={s.eyebrow}>
            <T en="Wicket Founding Humans" zh="Wicket 创始真人" />
          </p>
          <h1 className={s.h1}>
            <span className={`islot ${s.slot}`} data-i="humans" />
            <span>
              <T en="One badge per human." zh="每个真人一枚徽章。" />
              <br />
              <span className="y">
                <T en="Checked by a contract." zh="由合约把关。" />
              </span>
            </span>
          </h1>
          <p className="lede">
            <T
              en={
                <>
                  A soulbound badge for the people on the Wicket founding list. Before it mints, the badge contract asks Wicket on BNB
                  Chain: is this wallet on the list, does it still hold a <b>Binance Agent ID</b>, has it minted before. No server and no
                  allowlist file decide it. The art is drawn on-chain and turns red if the holder ever loses their Agent ID.
                </>
              }
              zh={
                <>
                  这是给 Wicket 创始名单上的人的灵魂绑定徽章。铸造前，徽章合约会在 BNB Chain 上询问 Wicket：这个钱包在名单上吗？它仍持有{" "}
                  <b>Binance Agent ID</b> 吗？它铸造过吗？决定这一切的不是服务器，也不是白名单文件。徽章图案在链上生成，持有者一旦失去
                  Agent ID，它就会变红。
                </>
              }
            />
          </p>
          <ul className={s.facts}>
            <li>
              <b>{data ? data.total : "–"}</b> <T en="minted so far" zh="枚已铸造" />
            </li>
            <li>
              <b>1</b> <T en="per human, ever" zh="每人永远一枚" />
            </li>
            <li>
              <a href={SITE.humansScan} target="_blank" rel="noreferrer">
                <T en="Verified contract" zh="已验证合约" /> {short(FOUNDING_HUMANS)} ↗
              </a>
            </li>
          </ul>
        </div>
        <div className={s.side}>
          <MintCard prompt={MINT_PROMPT} to={FOUNDING_HUMANS} calldata={MINT_CALLDATA} listUrl={listUrl} />
        </div>
      </section>

      <section className={`wrap ${s.section}`} id="wall">
        <h2 className="kicker">
          <span className="islot" data-i="humans-wall" />
          <span>
            <T en="The wall." zh="真人墙。" />
          </span>
        </h2>
        {data && data.humans.length > 0 ? (
          <ol className={s.wall}>
            {data.humans.map((h) => (
              <Badge key={h.id} h={h} />
            ))}
          </ol>
        ) : (
          <div className={s.empty}>
            <ol className={s.wall}>
              {[
                { n: "1", who: "you.ai", live: true },
                { n: "2", who: "next.ai", live: true },
                { n: "3", who: "lost.ai", live: false },
              ].map((p) => (
                <li key={p.n} className={s.badge} data-preview="">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the contract's own SVG */}
                  <img src={svgDataUri(previewSvg(p.n, p.who, p.live))} alt="" width={600} height={600} />
                </li>
              ))}
            </ol>
            <p>
              <T
                en="Preview of the art the contract draws. The first person on the founding list to send the mint call becomes Founding Human #1. A badge turns red if its holder loses their Agent ID."
                zh="合约绘制的图案预览。创始名单上第一个发送铸造调用的人，将成为创始真人 #1。持有者失去 Agent ID 时，徽章会变红。"
              />
            </p>
          </div>
        )}
      </section>

      <section className={`wrap ${s.section}`} id="gated">
        <h2 className="kicker">
          <span className="islot" data-i="humans-gated" />
          <span>
            <T en="Make any contract humans-only." zh="让任何合约只对真人开放。" />
          </span>
        </h2>
        <div className={s.gated}>
          <div className={s.mods}>
            <p className={s.modsLede}>
              <T
                en={
                  <>
                    The badge is the reference use of <b>WicketGated</b>, a small MIT contract any project on BNB Chain can inherit. Its{" "}
                    <code>mint</code> is just <code>onlyMemberOf(ROOM) oncePerHuman(&quot;mint&quot;)</code>. Gate an airdrop, a vote, a
                    faucet or a mint the same way.
                  </>
                }
                zh={
                  <>
                    这枚徽章是 <b>WicketGated</b> 的参考用法。WicketGated 是一个很小的 MIT 合约，BNB Chain 上任何项目都可以继承它。徽章的{" "}
                    <code>mint</code> 只用了 <code>onlyMemberOf(ROOM) oncePerHuman(&quot;mint&quot;)</code>。空投、投票、水龙头或铸造，
                    都可以用同样的方式加门槛。
                  </>
                }
              />
            </p>
            {MODS.map((m) => (
              <article key={m.k}>
                <code className={s.modK}>{m.k}</code>
                <p>
                  <T en={m.d} zh={m.zd} />
                </p>
              </article>
            ))}
            <p className={s.src}>
              <a href={`${SITE.github}/blob/main/contracts/src/WicketGated.sol`} target="_blank" rel="noreferrer">
                WicketGated.sol ↗
              </a>{" "}
              <a href={`${SITE.github}/blob/main/contracts/src/FoundingHumans.sol`} target="_blank" rel="noreferrer">
                FoundingHumans.sol ↗
              </a>
            </p>
          </div>
          <Snippet code={GATED_SNIPPET} label="Solidity" />
        </div>
      </section>
      <Footer />
    </main>
  );
}

function Badge({ h }: { h: Human }) {
  return (
    <li className={s.badge} data-live={h.live || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- on-chain SVG data URI */}
      <img src={h.image} alt={`Founding Human #${h.id}, ${h.name}`} width={600} height={600} />
      <p>
        <b>#{h.id}</b> {h.name}
      </p>
      <a href={`https://bscscan.com/token/${FOUNDING_HUMANS}?a=${h.id}`} target="_blank" rel="noreferrer">
        {short(h.owner)} ↗
      </a>
    </li>
  );
}
