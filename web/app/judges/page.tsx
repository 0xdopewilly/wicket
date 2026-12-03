import type { Metadata } from "next";
import Link from "next/link";
import { makeChain } from "@/lib/wicket/chain.ts";
import { SITE, short } from "@/lib/site.ts";
import { Footer } from "@/components/Footer.tsx";
import s from "./judges.module.css";

// One page for the Agent ID Hackathon judges: the four scoring criteria, each with the evidence
// behind it, and live numbers read from BNB Chain. Every claim links to something checkable.

export const revalidate = 60;

export const metadata: Metadata = {
  title: "For the judges · Wicket",
  description:
    "Wicket for the Binance Wallet × BNB Chain Agent ID Hackathon: how Agent ID sits at the core, what's live, how to try it in two minutes, and the on-chain proof.",
  openGraph: {
    title: "Wicket · For the judges",
    description: "One account per human, proven by Binance Agent ID on BNB Chain. The criteria, the evidence and the live numbers on one page.",
    url: "https://getwicket.vercel.app/judges",
  },
};

const WICKET = (process.env.WICKET_ADDRESS ?? SITE.contract) as `0x${string}`;
const RPCS = (process.env.BSC_RPC ?? "https://bsc-rpc.publicnode.com,https://bsc-dataseed.bnbchain.org").split(",");
const CODE = `${SITE.github}/blob/main/contracts/src/Wicket.sol`;
const TX = {
  deploy: "0x871cad805c3793f042ba6677ae7e80ba21c9cc4ce0db2a5f1d6cb1bf2039e547",
  seat: "0x37596d6476cc044f45cfe219f41d8d156a36a5407c8dcab808f29e3e1cad07e4",
  list: "0x23cf631df0f68af085c48cc71ad05ca7ada252a280c6e67ffbc3bdd5273f5660",
};
const tx = (h: string) => `https://bscscan.com/tx/${h}`;

type Ev = { t: React.ReactNode; href?: string; label?: string };
const CRITERIA: { w: number; name: string; claim: string; ev: Ev[] }[] = [
  {
    w: 30,
    name: "Agent ID application depth",
    claim: "Agent ID isn't a badge on the side. Without it there is no seat, no entry and no membership: it is the product's only notion of a person.",
    ev: [
      {
        t: "The contract refuses any wallet without a working Agent ID. isAgent checks balanceOf, then that handleOf resolves and that ownerOfHandle points back to the same wallet.",
        href: `${CODE}#L160-L165`,
        label: "Wicket.sol L160",
      },
      { t: "One seat per Agent ID in every room, enforced on-chain (AlreadySeated). A second account from the same person is refused.", href: `${CODE}#L72-L97`, label: "enter() L72" },
      {
        t: "The member's own agent does the verifying: it sends enter() from their Binance Agentic Wallet after a preview they confirm. Wicket never sees a wallet connection.",
        href: "/start",
        label: "/start",
      },
      { t: "Seats are re-checked live. If an Agent ID leaves the wallet, status() turns invalid, the Telegram gate re-mutes and Discord's 15-minute sweep removes the role.", href: `${CODE}#L137-L142`, label: "status() L137" },
      { t: "Agent ID names everywhere: name.ai resolves to a wallet in the preflight, and every list entry shows the holder's .ai name from the registry.", href: `/l/${SITE.foundingList}`, label: "Founding list" },
      { t: "Composable: any BNB Chain contract can gate a claim, mint or vote with isMember(room, wallet).", href: `${CODE}#L155-L157`, label: "isMember() L155" },
    ],
  },
  {
    w: 25,
    name: "Practicality and feasibility",
    claim: "Bot raids in Telegram groups, alt accounts in Discord, reply-farmed giveaways and sybil allowlists are daily problems. Wicket solves them without asking anyone to connect a wallet.",
    ev: [
      { t: "Admins add a bot and they're done: @wicketid_bot mutes newcomers until their agent takes a seat, then lets them in.", href: SITE.telegram, label: "@wicketid_bot" },
      { t: "Wicket Lists work wherever a link does: X posts, WhatsApp communities, DMs. No bot, no sign-up.", href: "/lists", label: "/lists" },
      { t: "An entry costs about 0.0000059 BNB in gas from the member's own wallet. Value 0, no tokens, no approvals, no custody.", href: tx(TX.list), label: "Real entry tx" },
      { t: "A setup check runs a real entry against BNB Chain without sending it and names the missing piece, so support doesn't fall on admins.", href: "/start", label: "Setup check" },
    ],
  },
  {
    w: 25,
    name: "Product completion",
    claim: "Everything below is live on BNB Chain mainnet and on this site today, not a mock-up.",
    ev: [
      { t: "Wicket contract v2, verified on BscScan and Sourcify.", href: SITE.bscscan, label: short(SITE.contract) },
      { t: "Telegram bot with join-request approval, a mute-until-verified gate and a live verify page inside Telegram.", href: SITE.telegram, label: "Telegram" },
      { t: "Discord app with /verify, /wicket-setup and a 15-minute sweep.", href: SITE.discordAdd, label: "Discord" },
      { t: "Wicket Lists with tickets, a live entries board, CSV export and block-hash draws.", href: "/lists", label: "/lists" },
      { t: "20 Foundry tests (unit, fuzz, invariant and a BNB Chain fork test against the real registry) and 80 web tests. MIT licensed.", href: SITE.github, label: "GitHub" },
      { t: "An agent skill and llms.txt so any agent can use Wicket without reading the site.", href: "/skill.md", label: "skill.md" },
    ],
  },
  {
    w: 20,
    name: "Innovation",
    claim: "Agent ID used as proof of one human, carried by the person's own agent, across every place people gather.",
    ev: [
      { t: "Verification by agent: the member's agent sends one transaction. No QR codes, no wallet pop-ups, no signatures on a website.", href: "/#how", label: "How it works" },
      { t: "A draw nobody can rig: winners come from the hash of the first block after a list closes, re-computable by anyone.", href: "/lists", label: "The draw" },
      { t: "Lists without a server: the link carries the list, the room is derived from it, and the entries live on BNB Chain.", href: "/docs#lists", label: "Docs" },
      { t: "Rooms are public, so one Agent ID-backed membership can unlock a Telegram group, a Discord role and an on-chain claim at once.", href: "/#builders", label: "Builders" },
    ],
  },
];

const TRY = [
  { k: "60 seconds", t: "Make a list", d: "Title, closing time, winners. You get a link. No Agent ID needed to make one.", href: "/lists" },
  { k: "30 seconds", t: "Check any Agent ID", d: "Type a name.ai. Wicket simulates a real entry on BNB Chain and shows every check.", href: "/start" },
  { k: "2 minutes", t: "Gate a Telegram group", d: "Add @wicketid_bot to a test group, then join it from a second account and watch the gate.", href: SITE.telegramAdd },
  { k: "Any time", t: "Read the chain", d: "Every seat and entry is an event on the Wicket contract. The gate log replays them live.", href: "/#live" },
];

export default async function JudgesPage() {
  const chain = makeChain(WICKET, RPCS);
  const stats = await chain.stats().catch(() => null);
  const humans = stats ? Number(stats.humans) : null;
  const seats = stats ? Number(stats.totalSeats) : null;

  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <p className={s.chip}>
          <i /> Binance Wallet × BNB Chain · Agent ID Hackathon · Agent Application Innovation Award
        </p>
        <h1 className={s.h1}>
          <span className={`islot ${s.slot}`} data-i="judges" />
          <span>
            Wicket, for
            <br />
            <span className="y">the judges.</span>
          </span>
        </h1>
        <p className="lede">
          <b>One account per human</b> for Telegram groups, Discord servers and any link you share. Each member&apos;s own agent proves it
          with their <b>Binance Agent ID</b>, in one transaction on <b>BNB Chain</b>.
        </p>
        <dl className={s.live}>
          <div>
            <dt>Agent ID holders seated</dt>
            <dd>{humans ?? "–"}</dd>
          </div>
          <div>
            <dt>Seats across rooms</dt>
            <dd>{seats ?? "–"}</dd>
          </div>
          <div>
            <dt>Contract</dt>
            <dd>
              <a href={SITE.bscscan} target="_blank" rel="noreferrer">
                {short(SITE.contract)} ↗
              </a>
            </dd>
          </div>
          <div>
            <dt>Network</dt>
            <dd>BNB Chain · 56</dd>
          </div>
        </dl>
        <p className={s.stamp}>Numbers read from BNB Chain, refreshed every minute.</p>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-try" />
          <span>Try it in two minutes.</span>
        </h2>
        <div className={s.try}>
          {TRY.map((c) => (
            <a key={c.t} href={c.href} className={s.tryCard} {...(c.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
              <span className={s.k}>{c.k}</span>
              <h3>{c.t}</h3>
              <p>{c.d}</p>
              <span className={s.go} aria-hidden>
                ↗
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-flow" />
          <span>How it fits together.</span>
        </h2>
        <Flow />
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-criteria" />
          <span>The four criteria.</span>
        </h2>
        <ol className={s.criteria}>
          {CRITERIA.map((c) => (
            <li key={c.name} className={s.crit}>
              <div className={s.weight}>
                <b>{c.w}</b>
                <span>%</span>
              </div>
              <div className={s.critBody}>
                <h3>{c.name}</h3>
                <p className={s.claim}>{c.claim}</p>
                <ul className={s.ev}>
                  {c.ev.map((e, i) => (
                    <li key={i}>
                      <span>{e.t}</span>
                      {e.href && (
                        <a href={e.href} {...(e.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                          {e.label} ↗
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-proof" />
          <span>On-chain proof.</span>
        </h2>
        <dl className={s.proof}>
          <Row k="Wicket contract" v={SITE.contract} href={SITE.bscscan} note="Verified on BscScan" />
          <Row k="Sourcify" v="Full match" href={SITE.sourcify} />
          <Row k="Agent ID registry" v={SITE.registry} href={`https://bscscan.com/address/${SITE.registry}`} note="SPACE ID Agent ID (AI)" />
          <Row k="Deployed" v={`Block ${SITE.deployBlock.toLocaleString("en-US")}`} href={tx(TX.deploy)} />
          <Row k="First seat (Telegram)" v={short(TX.seat)} href={tx(TX.seat)} note="dopewilly.ai" />
          <Row k="First list entry" v={short(TX.list)} href={tx(TX.list)} note="Founding list" />
          <Row k="Live state" v="/state.json · /log.json" href="/state.json" />
          <Row k="Source" v="github.com/0xdopewilly/wicket" href={SITE.github} note="MIT" />
        </dl>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-honest" />
          <span>Not solved yet.</span>
        </h2>
        <ul className={s.limits}>
          <li>
            <b>Developer Mode.</b> Binance only lets agents make contract calls with Developer Mode on. It takes a minute, but it is the
            biggest step for new members, so <Link href="/start">/start</Link> walks through it and checks the result.
          </li>
          <li>
            <b>One Agent ID, one person.</b> Wicket trusts that each Agent ID belongs to one human, as Binance issues them. It doesn&apos;t add
            its own identity check on top, by design: nothing personal ever reaches Wicket.
          </li>
          <li>
            <b>Old lists read slowly the first time.</b> A list open for months means many log windows on first load; after that, reads are
            cached.
          </li>
        </ul>
      </section>
      <Footer />
    </main>
  );
}

function Row({ k, v, href, note }: { k: string; v: string; href: string; note?: string }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd>
        <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
          {v} ↗
        </a>
        {note && <small>{note}</small>}
      </dd>
    </div>
  );
}

/** The whole system in one picture: who acts, what the contract checks, who reads it. */
function Flow() {
  return (
    <div className={s.flow}>
      <div className={s.col}>
        <div className={s.node}>
          <small>Person</small>
          <b>Member</b>
          <span>Gets a link from the bot, or opens a list</span>
        </div>
        <div className={s.arrow}>
          <span>pastes one prompt</span>
        </div>
        <div className={s.node}>
          <small>Their agent</small>
          <b>Binance Agentic Wallet</b>
          <span>Previews the call; the member confirms</span>
        </div>
      </div>
      <div className={s.mid}>
        <div className={s.hline}>
          <span>enter(room, pass)</span>
        </div>
        <div className={`${s.node} ${s.hot}`}>
          <small>BNB Chain</small>
          <b>Wicket contract</b>
          <span>One seat per Agent ID per room</span>
        </div>
        <div className={s.check}>
          <span>isAgent: balanceOf · handleOf · ownerOfHandle</span>
        </div>
        <div className={s.node}>
          <small>BNB Chain</small>
          <b>Agent ID registry</b>
          <span>SPACE ID Agent ID, non-transferable</span>
        </div>
      </div>
      <div className={s.col}>
        <div className={s.node}>
          <small>Reads status()</small>
          <b>Telegram and Discord</b>
          <span>Admit, re-mute, sweep roles</span>
        </div>
        <div className={s.node}>
          <small>Reads the events</small>
          <b>Wicket Lists</b>
          <span>Entries board, CSV, block-hash draw</span>
        </div>
        <div className={s.node}>
          <small>Calls isMember()</small>
          <b>Any contract</b>
          <span>Gate a claim, a mint or a vote</span>
        </div>
      </div>
    </div>
  );
}
