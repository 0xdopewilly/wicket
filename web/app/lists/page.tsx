import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/site.ts";
import { CreateList } from "@/components/lists/CreateList.tsx";
import { Ribbon } from "@/components/home/Ribbon.tsx";
import { Footer } from "@/components/Footer.tsx";
import { T } from "@/lib/i18n.tsx";
import s from "./lists.module.css";

export const metadata: Metadata = {
  title: "Wicket Lists · One entry per human, anywhere",
  description:
    "Giveaways on X, WhatsApp communities, allowlists: make a list, share the link, and each person's agent takes one seat with their Binance Agent ID. Winners drawn from a block hash.",
  openGraph: {
    images: [OG_IMAGE],
    title: "Wicket Lists · One entry per human, anywhere",
    description: "Make a list, share the link. One entry per Binance Agent ID, checked on BNB Chain. A draw nobody can rig.",
    url: "https://getwicket.vercel.app/lists",
  },
};

const PLACES = [
  {
    k: "X",
    t: "Giveaways",
    d: "Post the link. Bots and alt accounts can reply all day; only one entry per human lands on the list.",
    zt: "抽奖活动",
    zd: "直接发链接。机器人和小号可以刷一整天回复，但每个真人只会在名单上留下一次报名。",
  },
  {
    k: "WhatsApp",
    t: "Communities",
    d: "No bot to install and nothing to approve. Members open the link and their agent takes a seat.",
    zt: "社群",
    zd: "不用安装机器人，也不用审批。成员打开链接，他们的 Agent 就会入座。",
  },
  {
    k: "Telegram",
    t: "Drops and roll calls",
    d: "For chats where you can't or won't add a bot. The link works in any group, channel or DM.",
    zt: "空投与点名",
    zd: "适合不能或不想添加机器人的聊天。链接在任何群组、频道或私信里都能用。",
  },
  {
    k: "BNB Chain",
    t: "Allowlists",
    d: "Every list is a room on the Wicket contract. Gate a mint or a claim with isMember(room, wallet).",
    zt: "白名单",
    zd: "每份名单都是 Wicket 合约上的一个房间。用 isMember(room, wallet) 为铸造或领取设置门槛。",
  },
] as const;

const DRAW = [
  {
    n: "01",
    t: "The list closes",
    d: "Entries are BNB Chain transactions. The pool is every entry before the first block after closing time.",
    zt: "名单截止",
    zd: "每次报名都是一笔 BNB Chain 交易。参与池包含截止时间后第一个区块之前的全部报名。",
  },
  {
    n: "02",
    t: "A block hash nobody knew",
    d: "The seed is that block's hash, mixed with the list's room. Not the creator, not Wicket: nobody could know it before.",
    zt: "一个无人预知的区块哈希",
    zd: "种子是该区块的哈希，再混入名单的房间标识。创建者不知道，Wicket 也不知道：事先谁都无法得知。",
  },
  {
    n: "03",
    t: "Anyone can re-run it",
    d: "Winners are picked from the seed with a public formula. Download the entries, take the hash, and get the same names.",
    zt: "任何人都能复算",
    zd: "中奖者由种子按公开公式选出。下载报名记录，拿到区块哈希，就能算出同样的中奖名单。",
  },
] as const;

export default function ListsPage() {
  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <div className={s.copy}>
          <h1 className={s.h1}>
            <span className={`islot ${s.slot}`} data-i="lists" />
            <span>
              <T en="One entry per human." zh="每人限报一次。" />
              <br />
              <span className="y">
                <T en="Anywhere." zh="随处可用。" />
              </span>
            </span>
          </h1>
          <p className="lede">
            <T
              en={
                <>
                  Make a list and share the link: on X, in a WhatsApp community, in a DM. Each person enters through their own agent with
                  their <b>Binance Agent ID</b>, and BNB Chain keeps it to <b>one entry per human</b>. Add a closing time and Wicket draws
                  winners from a block hash nobody could know in advance.
                </>
              }
              zh={
                <>
                  创建一份名单，把链接分享出去：发在 X 上、WhatsApp 社群里或私信中。每个人用自己的 Agent 和 <b>Binance Agent ID</b>{" "}
                  报名，BNB Chain 确保<b>每人限报一次</b>。设置截止时间后，Wicket 会用一个事先无人能知的区块哈希抽出中奖者。
                </>
              }
            />
          </p>
          <ul className={s.facts}>
            <li>
              <T
                en={
                  <>
                    <b>0</b> bots to install
                  </>
                }
                zh={
                  <>
                    <b>0</b> 个机器人要装
                  </>
                }
              />
            </li>
            <li>
              <T
                en={
                  <>
                    <b>0</b> sign-ups
                  </>
                }
                zh={
                  <>
                    <b>0</b> 次注册
                  </>
                }
              />
            </li>
            <li>
              <T
                en={
                  <>
                    <b>1</b> entry per Agent ID
                  </>
                }
                zh={
                  <>
                    每个 Agent ID 限报 <b>1</b> 次
                  </>
                }
              />
            </li>
          </ul>
        </div>
        <div className={s.form}>
          <CreateList />
        </div>
      </section>

      <Ribbon
        label="Post it on X, drop it in WhatsApp. One entry per human, drawn from a block hash."
        front={["Post it on X", "Drop it in WhatsApp", "One entry per human", "Drawn from a block hash"]}
        back={["Reply farms", "Alt accounts", "Bot armies", "Rigged draws"]}
        strike
        zh={{
          label: "发到 X，丢进 WhatsApp。每人限报一次，用区块哈希开奖。",
          front: ["发到 X", "丢进 WhatsApp", "每人限报一次", "区块哈希开奖"],
          back: ["刷回复", "小号", "机器人大军", "暗箱开奖"],
        }}
      />

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="lists-where" />
          <span>
            <T en="Works wherever a link does." zh="链接能到的地方，它都能用。" />
          </span>
        </h2>
        <div className={s.places}>
          {PLACES.map((p) => (
            <article key={p.k} className={s.place}>
              <p className={s.placeK}>{p.k}</p>
              <h3>
                <T en={p.t} zh={p.zt} />
              </h3>
              <p>
                <T en={p.d} zh={p.zd} />
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="lists-draw" />
          <span>
            <T en="A draw nobody can rig." zh="开奖，没人能操纵。" />
          </span>
        </h2>
        <ol className={s.draw}>
          {DRAW.map((d) => (
            <li key={d.n}>
              <span className={s.n}>{d.n}</span>
              <h3>
                <T en={d.t} zh={d.zt} />
              </h3>
              <p>
                <T en={d.d} zh={d.zd} />
              </p>
            </li>
          ))}
        </ol>
        <pre className={s.formula}>{`seed   = keccak256(blockHash ‖ room)
winner = pool.removeAt( keccak256(seed ‖ i) mod pool.length )`}</pre>
      </section>
      <Footer />
    </main>
  );
}
