import type { Metadata } from "next";
import { Footer } from "@/components/Footer.tsx";
import { Copy } from "@/components/Copy.tsx";
import { SITE } from "@/lib/site.ts";
import { T } from "@/lib/i18n.tsx";
import s from "./docs.module.css";

export const metadata: Metadata = {
  title: "Docs · Wicket",
  description: "How to verify with Wicket, add it to Telegram or Discord, use it from an agent, and build on the contract.",
};

const TOC = [
  ["overview", "Overview"],
  ["members", "Verify as a member"],
  ["telegram", "Add to Telegram"],
  ["discord", "Add to Discord"],
  ["lists", "Wicket Lists"],
  ["keys", "Wicket Keys"],
  ["badges", "Live badges"],
  ["agents", "For agents"],
  ["contract", "Contract"],
  ["builders", "Build on it"],
  ["privacy", "Privacy and limits"],
  ["self-host", "Run your own"],
] as const;

function Code({ children }: { children: string }) {
  return (
    <div className={s.code}>
      <div className={s.codeBar}>
        <Copy text={children} />
      </div>
      <pre>{children}</pre>
    </div>
  );
}

export default function Docs() {
  return (
    <>
      <main className={`wrap ${s.docs}`}>
        <aside className={s.toc}>
          <p className={s.tocTitle}>Docs</p>
          <nav>
            {TOC.map(([id, label]) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>
        </aside>
        <article className={s.body}>
          <section id="overview">
            <h1>
              <span className="islot" data-i="docs" /> <T en="Wicket docs" zh="Wicket 文档" />
            </h1>
            <T
              en={null}
              zh={
                <p className={s.lead} lang="zh-CN">
                  技术文档目前只有英文版。想直接上手？<a href="/start">中文设置指南</a>会一步步带你完成。
                </p>
              }
            />
            <p className={s.lead}>
              Wicket keeps a Telegram group or Discord server to one account per human. A member proves it with their
              Binance Agent ID: their own agent sends one transaction that takes a seat on BNB Chain. The contract only
              seats wallets that hold an Agent ID, one seat per Agent ID per community, and one Agent ID per account.
            </p>
            <ul className={s.facts}>
              <li>
                <b>Contract</b>{" "}
                <a href={SITE.bscscan} target="_blank" rel="noreferrer">
                  <code>{SITE.contract}</code>
                </a>{" "}
                on BNB Chain (56), verified on BscScan and Sourcify
              </li>
              <li>
                <b>Agent ID registry</b> <code>{SITE.registry}</code>
              </li>
              <li>
                <b>Telegram</b>{" "}
                <a href={SITE.telegram} target="_blank" rel="noreferrer">
                  @wicketid_bot
                </a>{" "}
                · <b>Discord</b>{" "}
                <a href={SITE.discordAdd} target="_blank" rel="noreferrer">
                  add the app
                </a>{" "}
                · <b>Source</b>{" "}
                <a href={SITE.github} target="_blank" rel="noreferrer">
                  GitHub (MIT)
                </a>
              </li>
            </ul>
          </section>

          <section id="members">
            <h2>Verify as a member</h2>
            <ol>
              <li>
                Tap <b>Verify with Agent ID</b> (Telegram welcome message or Discord panel), or type <code>/verify</code>.
              </li>
              <li>
                Wicket sends you an instruction privately: a Telegram DM, or a message only you can see on Discord. It
                contains the contract address, <code>value: 0</code> and the call data.
              </li>
              <li>
                Paste it to Binance AI Pro, or to your own agent with the Agentic Wallet skill. Developer Mode must be on
                (Binance App → Agentic Wallet → Settings → Developer Mode).
              </li>
              <li>Your agent shows you a preview. Check it calls Wicket with value 0, then confirm.</li>
              <li>
                Tap <b>Check my seat</b>. You are unmuted on Telegram, or get the <b>Wicket Verified</b> role on Discord.
              </li>
            </ol>
            <p>Cost: BNB gas only, about one cent, once per community.</p>
            <h3>Move your seat to another account</h3>
            <p>
              Ask your agent to call <code>leave</code> for that community (the skill knows how), then verify the new
              account. The old account is muted the next time it speaks on Telegram, or loses the role within 15 minutes
              on Discord.
            </p>
            <h3>New wallet, or lost your Agent ID</h3>
            <p>
              A seat held by a wallet that no longer has an Agent ID stops counting. Send the same instruction from the
              wallet that holds your Agent ID now, and it takes the seat over.
            </p>
          </section>

          <section id="telegram">
            <h2>Add to Telegram</h2>
            <ol>
              <li>
                Add{" "}
                <a href={SITE.telegramAdd} target="_blank" rel="noreferrer">
                  @wicketid_bot
                </a>{" "}
                to your group.
              </li>
              <li>
                Make it an admin with <b>Ban users</b> (to mute), <b>Delete messages</b> and <b>Invite users</b>. It posts
                “Wicket is on”.
              </li>
              <li>
                New members are muted until they verify. Existing members are never muted; they can verify with{" "}
                <code>/verify</code>. <code>/wicket</code> shows the seat count read from BNB Chain.
              </li>
            </ol>
            <h3>Approve-only mode</h3>
            <p>
              Turn on <b>Approve new members</b> in the group settings. Wicket then approves join requests from people who
              already hold a seat, and sends everyone else the agent instruction by DM. Unverified people never see the
              group.
            </p>
            <h3>Re-locking</h3>
            <p>
              When an account speaks, Wicket reads <code>status(room, pass)</code> (at most every 3 minutes per member).
              If the account once held a seat and lost it, the message is deleted and the account is muted with a verify
              button. If BNB Chain can&apos;t be read, nothing happens. The group owner and admins can&apos;t be muted by
              any bot.
            </p>
          </section>

          <section id="discord">
            <h2>Add to Discord</h2>
            <ol>
              <li>
                <a href={SITE.discordAdd} target="_blank" rel="noreferrer">
                  Add the app
                </a>
                . It asks for Manage Roles, View Channels, Send Messages and Embed Links.
              </li>
              <li>
                In a channel newcomers can see, run <code>/wicket-setup</code> (needs Manage Roles). It creates the{" "}
                <b>Wicket Verified</b> role with no permissions and posts the verify panel.
              </li>
              <li>
                Lock the rest of the server to that role: in each channel&apos;s permissions, turn off View Channel for
                @everyone and turn it on for Wicket Verified.
              </li>
            </ol>
            <p>
              <code>/verify</code> and <code>/wicket</code> work in any channel. Every 15 minutes Wicket re-checks every
              role holder with <code>checkMany</code> and removes the role where the seat is gone. Wicket refuses to hand
              out the role if someone gives it moderator or admin permissions, and its own role must sit above it.
            </p>
          </section>

          <section id="lists">
            <h2>Wicket Lists</h2>
            <p>
              A list is one entry per human, anywhere a link can go: an X giveaway, a WhatsApp community, an allowlist. There is no
              bot and no database. <a href="/lists">Make one</a> with a title, an optional closing time and a number of winners; the
              link is the list.
            </p>
            <ol>
              <li>
                <b>Room.</b> The list&apos;s room is <code>keccak256(&quot;wicket:list:v1:&quot; + id)</code>, where the id is the last
                part of the link. It&apos;s public on purpose, so any contract can check <code>isMember(room, wallet)</code>.
              </li>
              <li>
                <b>Entry.</b> An entrant gets a ticket: a pass with an optional handle in its first bytes and 16 random bytes after
                it, so nobody can take someone else&apos;s pass ahead of them. Their agent calls <code>enter(room, pass)</code>. The
                contract seats one pass per Agent ID per room, so a second account gets nothing.
              </li>
              <li>
                <b>Draw.</b> When a list with winners closes, the pool is every entry before the first block after closing time, in
                (block, log index) order. The seed is <code>keccak256(blockHash ‖ room)</code> of that block, and winner{" "}
                <code>i</code> is removed from the pool at <code>keccak256(seed ‖ i) mod pool.length</code>. Anyone can re-run it from
                the CSV and the block hash.
              </li>
            </ol>
            <p>
              Handles are typed by entrants and prove nothing; the Agent ID name next to each entry is read from the registry and
              does. Lists are made by anyone, and Wicket doesn&apos;t vet titles. The agent instruction never includes the list&apos;s
              title, so a list can&apos;t smuggle text into an entrant&apos;s agent.
            </p>
            <Code>{`GET  /api/lists/<id>                 entries, count, draw
GET  /api/lists/<id>/ticket?label=x  a fresh pass + the call for your agent
GET  /api/lists/<id>?pass=0x…        is this pass seated yet
GET  /api/lists/<id>/csv             every entry, for your own checks`}</Code>
          </section>

          <section id="keys">
            <h2>Wicket Keys</h2>
            <p>
              One API key per human. Free tiers, trials and faucets get farmed by people who make endless keys, and an agent can
              make a thousand a minute. A Wicket key only works while its owner&apos;s agent holds a seat for it, and a seat needs
              an Agent ID. <a href="/keys">Get a key</a> for the live Human Check API, or add Wicket Keys to your own API: there is
              nothing to sign up for.
            </p>
            <ol>
              <li>
                <b>Service.</b> Your API picks a name, ideally its domain. Its room is{" "}
                <code>keccak256(&quot;wicket:keys:v1:&quot; + service)</code>.
              </li>
              <li>
                <b>Key.</b> <code>wk_&lt;service&gt;_&lt;32 random hex&gt;</code>, made on the owner&apos;s device. Its pass is{" "}
                <code>keccak256(&quot;wicket:key:v1:&quot; + key)</code>: only that fingerprint goes on chain.
              </li>
              <li>
                <b>On and off.</b> The owner&apos;s agent calls <code>enter(room, pass)</code>, one seat per Agent ID per room, so one
                live key per human. A leaked key is killed with <code>leave(room)</code>.
              </li>
              <li>
                <b>Check.</b> <code>check(room, pass)</code> returns <code>(holder, valid)</code> in one free read. Count your rate
                limit by <code>holder</code>, so swapping keys never buys a second free tier.
              </li>
            </ol>
            <Code>{`GET  /api/keys/new?service=<name>     a fresh key + the call that turns it on
POST /api/keys/ticket {service, pass}  the call for a key you made yourself
POST /api/keys/check {key}             live | pending | revoked | lost, and the holder
GET  /api/human?who=<name.ai|0x…>      demo API, Authorization: Bearer wk_human-check_…`}</Code>
          </section>

          <section id="badges">
            <h2>Live badges</h2>
            <p>
              Show how many verified humans you have, anywhere an image goes: a website, a README, a docs page. The number is read
              from BNB Chain each time the badge loads (cached for a minute).
            </p>
            <p>
              <img src="/badge/wicket/humans.svg" alt="Wicket verified humans" height={24} />
            </p>
            <Code>{`/badge/wicket/humans.svg        every Agent ID that has taken a Wicket seat
/badge/list/<list id>.svg       people on a Wicket List
/badge/key/<service>.svg        humans who took a key seat for an API
/badge/tg/<token>.svg           a Telegram group: run /wicket in the group to get it
/badge/dc/<token>.svg           a Discord server: run /wicket in the server to get it

Markdown:  ![Wicket](${SITE.url}/badge/wicket/humans.svg)`}</Code>
            <p>
              Group and server badges use a token the bot signs, so nobody can turn a chat id into a member count unless the bot
              handed the badge out.
            </p>
          </section>

          <section id="agents">
            <h2>For agents</h2>
            <p>Install the skill, or read it at <a href="/skill.md">/skill.md</a> (and <a href="/llms.txt">/llms.txt</a>).</p>
            <Code>{SITE.skill}</Code>
            <p>
              Or connect the MCP server,{" "}
              <a href="https://www.npmjs.com/package/wicket-mcp" target="_blank" rel="noreferrer">
                wicket-mcp
              </a>{" "}
              (source in{" "}
              <a href={`${SITE.github}/tree/main/mcp`} target="_blank" rel="noreferrer">
                mcp/
              </a>
              , listed in the official MCP Registry as <code>io.github.0xdopewilly/wicket-mcp</code>). It has seven tools to
              check an Agent ID, make and read lists, get the call that enters one, read verify links and ask the contract
              about membership. It never holds keys or sends anything.
            </p>
            <Code>{`claude mcp add wicket -- npx -y wicket-mcp`}</Code>
            <p>Before anything else, check the instruction:</p>
            <ul>
              <li>
                the target is exactly <code>{SITE.contract}</code>;
              </li>
              <li>
                the value is <code>0</code>;
              </li>
              <li>
                the data starts with <code>0x88565243</code> (<code>enter(bytes32,bytes32)</code>) and has 136 hex
                characters after <code>0x</code>.
              </li>
            </ul>
            <Code>{`baw wallet settings --json        # devMode.enabled must be true
baw contract-call preview --binanceChainId 56 --from <wallet> \\
  --to ${SITE.contract} --value 0 --inputData <hex> --json
# show parsedTx, simulationResult and risks; on a clear yes:
baw contract-call execute --requestId <id> --json`}</Code>
            <p>Simulation errors:</p>
            <ul>
              <li>
                <code>NoAgentID()</code>: the wallet has no Agent ID.
              </li>
              <li>
                <code>AlreadySeated(bytes32)</code>: this Agent ID already sits in that community. Leave first to move it.
              </li>
              <li>
                <code>PassTaken(address)</code>: the account is backed by another Agent ID that is still valid.
              </li>
            </ul>
            <p>
              To leave: the room tag is hex characters 10–73 of the enter data. The call data is <code>0x5265303c</code>{" "}
              followed by that tag. Never ask for seed phrases, keys, pairing codes or QR scans; Wicket never needs them.
            </p>
          </section>

          <section id="contract">
            <h2>Contract</h2>
            <p>
              No owner, admin, upgrade, pause, mint, fees or withdraw. Every function is non-payable. The only external
              calls are read-only views on the Agent ID registry.
            </p>
            <table className={s.table}>
              <tbody>
                {[
                  ["enter(bytes32 room, bytes32 pass)", "Take a seat. A pass held by a wallet that no longer has an Agent ID is taken over."],
                  ["leave(bytes32 room)", "Give up your seat in a room."],
                  ["check(room, pass) → (holder, valid)", "valid re-checks the Agent ID every time."],
                  ["status(room, pass) → (holder, valid, wasUsed)", "wasUsed && !valid means the account lost its seat."],
                  ["checkMany(room, passes) → bool[]", "Batch re-check."],
                  ["isMember(room, wallet) → bool", "For other contracts."],
                  ["isAgent(address) → bool", "balanceOf > 0 and the .ai handle resolves back."],
                  ["seats(room), roomsOf(holder), totalSeats(), humans(), used(room, pass)", "Counters and flags."],
                ].map(([f, d]) => (
                  <tr key={f}>
                    <td>
                      <code>{f}</code>
                    </td>
                    <td>{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Events: <code>Entered(room, holder, pass)</code>, <code>Left(room, holder, pass)</code>. Errors:{" "}
              <code>EmptyTag</code>, <code>NoAgentID</code>, <code>AlreadySeated(pass)</code>, <code>PassTaken(holder)</code>,{" "}
              <code>NotSeated</code>.
            </p>
          </section>

          <section id="builders">
            <h2>Build on it</h2>
            <p>
              Limit an airdrop, allowlist or vote to the verified humans of one community. Discord admins get their room
              tag from <code>/wicket-setup</code>.
            </p>
            <Code>{`interface IWicket {
    function isMember(bytes32 room, address who) external view returns (bool);
}

IWicket constant WICKET = IWicket(${SITE.contract});

function claim() external {
    require(WICKET.isMember(ROOM, msg.sender), "verified members only");
    // one claim per human of that community
}`}</Code>
            <p>
              Or inherit <a href={`${SITE.github}/blob/main/contracts/src/WicketGated.sol`}>WicketGated</a> and use its modifiers:{" "}
              <code>onlyHuman</code> (a working Agent ID), <code>onlyMemberOf(room)</code> (a verified member of a room) and{" "}
              <code>oncePerHuman(action)</code>. <a href="/humans">Wicket Founding Humans</a> is the live example: a soulbound badge
              whose <code>mint</code> is <code>onlyMemberOf(FOUNDING_LIST) oncePerHuman(&quot;mint&quot;)</code>.
            </p>
            <p>
              Live numbers: <a href="/state.json">/state.json</a>.
            </p>
          </section>

          <section id="privacy">
            <h2>Privacy and limits</h2>
            <ul>
              <li>Seats store two HMAC tags. Outsiders can&apos;t tell which community or account a seat belongs to.</li>
              <li>Telegram and Discord tags live in separate namespaces and never collide.</li>
              <li>
                Members of a community share its room tag, so they could list which Agent IDs sit in it, but not which
                account each one uses.
              </li>
              <li>
                Whoever runs the bot holds the tag key and could link accounts to wallets. Wicket&apos;s bot stores nothing
                and shows no one&apos;s wallet or .ai name. Run your own if that matters to you.
              </li>
              <li>
                A pending transaction is public, so someone could seat a copied pass first. That spends their own seat in
                that community, and the member still gets in.
              </li>
            </ul>
          </section>

          <section id="self-host">
            <h2>Run your own</h2>
            <p>
              Deploy <code>web/</code> from the repository to any Node host and set:
            </p>
            <Code>{`WICKET_TAG_SECRET=        # 32+ random bytes; losing it orphans every seat
WICKET_ADDRESS=${SITE.contract}
TELEGRAM_BOT_TOKEN=  TELEGRAM_BOT_USERNAME=  TELEGRAM_WEBHOOK_SECRET=
DISCORD_APP_ID=  DISCORD_PUBLIC_KEY=  DISCORD_BOT_TOKEN=  CRON_SECRET=

node scripts/set-webhook.ts https://<host>/api/telegram
node scripts/discord-register.ts https://<host>/api/discord`}</Code>
          </section>
        </article>
      </main>
      <Footer />
    </>
  );
}
