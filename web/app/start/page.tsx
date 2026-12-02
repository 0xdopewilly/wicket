import type { Metadata } from "next";
import { Start } from "@/components/start/Start.tsx";
import { Footer } from "@/components/Footer.tsx";
import { SITE, short } from "@/lib/site.ts";
import s from "./start.module.css";

export const metadata: Metadata = {
  title: "Start · Get on a Wicket list",
  description:
    "From Binance Agent ID to your first Wicket entry: claim the ID, pick your agent, turn on Developer Mode, add a little BNB. About five minutes, once.",
  openGraph: {
    title: "Get on a Wicket list in four steps",
    description: "Claim your Binance Agent ID, pick your agent, turn on Developer Mode, add a little BNB. Then every list is one paste.",
    url: "https://getwicket.vercel.app/start",
  },
};

const FAQ = [
  {
    q: "My agent says Developer Mode is off.",
    a: "Turn it on in step 03. It lasts 7 days and each use extends it, so if you haven't entered anything for a week it may have expired. Turn it on again the same way.",
  },
  {
    q: "It says there isn't enough BNB for gas.",
    a: "Your Agentic Wallet needs a little BNB on BNB Chain (not on another network). About 0.0001 BNB covers more than 15 entries.",
  },
  {
    q: "Wicket says this Agent ID already has a seat.",
    a: "That's the rule doing its job: one entry per Agent ID on each list. Your first entry counts; a second account can't add another.",
  },
  {
    q: "Is it safe to send?",
    a: `An entry is one call to the Wicket contract (${short(SITE.contract)}, verified on BscScan) with value 0: no tokens move, nothing is approved, and your agent shows you the preview before you confirm.`,
  },
  {
    q: "What does Wicket learn about me?",
    a: "Only what an entry puts on BNB Chain: your Agentic Wallet address, your .ai name and the handle you choose for the list. No email, no phone number, no login.",
  },
  {
    q: "I don't have the Binance App.",
    a: "You'll need it: the Agent ID is claimed there, and it's how Wicket knows each entry is a different person.",
  },
] as const;

export default function StartPage() {
  return (
    <main>
      <section className={`wrap ${s.hero}`}>
        <h1 className={s.h1}>
          <span className={`islot ${s.slot}`} data-i="start" />
          <span>
            Get on a list
            <br />
            <span className="y">in four steps.</span>
          </span>
        </h1>
        <p className="lede">
          Wicket needs three things from you: a <b>Binance Agent ID</b>, an <b>agent</b> that can use your Agentic Wallet, and a little{" "}
          <b>BNB</b> for gas. It takes about five minutes, once. After that, every list is one paste.
        </p>
        <ul className={s.facts}>
          <li>
            <b>~5</b> minutes, once
          </li>
          <li>
            <b>0</b> tokens or approvals
          </li>
          <li>
            <b>1</b> entry per Agent ID
          </li>
        </ul>
      </section>

      <section className={`wrap ${s.main}`}>
        <Start />
      </section>

      <section className={`wrap ${s.faq}`}>
        <h2 className="kicker">
          <span className="islot" data-i="start-faq" />
          <span>If something stops you.</span>
        </h2>
        <div className={s.qs}>
          {FAQ.map((f) => (
            <details key={f.q} className={s.q}>
              <summary>
                {f.q}
                <i aria-hidden />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <Footer />
    </main>
  );
}
