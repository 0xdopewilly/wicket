import type { Metadata } from "next";
import { CreateList } from "@/components/lists/CreateList.tsx";
import { Ribbon } from "@/components/home/Ribbon.tsx";
import { Footer } from "@/components/Footer.tsx";
import s from "./lists.module.css";

export const metadata: Metadata = {
  title: "Wicket Lists · One entry per human, anywhere",
  description:
    "Giveaways on X, WhatsApp communities, allowlists: make a list, share the link, and each person's agent takes one seat with their Binance Agent ID. Winners drawn from a block hash.",
  openGraph: {
    title: "Wicket Lists · One entry per human, anywhere",
    description: "Make a list, share the link. One entry per Binance Agent ID, checked on BNB Chain. A draw nobody can rig.",
    url: "https://getwicket.vercel.app/lists",
  },
};

const PLACES = [
  { k: "X", t: "Giveaways", d: "Post the link. Bots and alt accounts can reply all day; only one entry per human lands on the list." },
  { k: "WhatsApp", t: "Communities", d: "No bot to install and nothing to approve. Members open the link and their agent takes a seat." },
  { k: "Telegram", t: "Drops and roll calls", d: "For chats where you can't or won't add a bot. The link works in any group, channel or DM." },
  { k: "BNB Chain", t: "Allowlists", d: "Every list is a room on the Wicket contract. Gate a mint or a claim with isMember(room, wallet)." },
] as const;

const DRAW = [
  { n: "01", t: "The list closes", d: "Entries are BNB Chain transactions. The pool is every entry before the first block after closing time." },
  { n: "02", t: "A block hash nobody knew", d: "The seed is that block's hash, mixed with the list's room. Not the creator, not Wicket: nobody could know it before." },
  { n: "03", t: "Anyone can re-run it", d: "Winners are picked from the seed with a public formula. Download the entries, take the hash, and get the same names." },
] as const;

export default function ListsPage() {
  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <div className={s.copy}>
          <h1 className={s.h1}>
            <span className={`islot ${s.slot}`} data-i="lists" />
            <span>
              One entry per human.
              <br />
              <span className="y">Anywhere.</span>
            </span>
          </h1>
          <p className="lede">
            Make a list and share the link: on X, in a WhatsApp community, in a DM. Each person enters through their own agent with their{" "}
            <b>Binance Agent ID</b>, and BNB Chain keeps it to <b>one entry per human</b>. Add a closing time and Wicket draws winners from a
            block hash nobody could know in advance.
          </p>
          <ul className={s.facts}>
            <li>
              <b>0</b> bots to install
            </li>
            <li>
              <b>0</b> sign-ups
            </li>
            <li>
              <b>1</b> entry per Agent ID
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
      />

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="lists-where" />
          <span>Works wherever a link does.</span>
        </h2>
        <div className={s.places}>
          {PLACES.map((p) => (
            <article key={p.k} className={s.place}>
              <p className={s.placeK}>{p.k}</p>
              <h3>{p.t}</h3>
              <p>{p.d}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="lists-draw" />
          <span>A draw nobody can rig.</span>
        </h2>
        <ol className={s.draw}>
          {DRAW.map((d) => (
            <li key={d.n}>
              <span className={s.n}>{d.n}</span>
              <h3>{d.t}</h3>
              <p>{d.d}</p>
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
