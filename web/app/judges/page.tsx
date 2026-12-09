import type { Metadata } from "next";
import Link from "next/link";
import { makeChain } from "@/lib/wicket/chain.ts";
import { SITE, short, OG_IMAGE } from "@/lib/site.ts";
import { Footer } from "@/components/Footer.tsx";
import { T } from "@/lib/i18n.tsx";
import s from "./judges.module.css";

// One page for the Agent ID Hackathon judges: the four scoring criteria, each with the evidence
// behind it, and live numbers read from BNB Chain. Every claim links to something checkable.

export const revalidate = 60;

export const metadata: Metadata = {
  title: "For the judges · Wicket",
  description:
    "Wicket for the Binance Wallet × BNB Chain Agent ID Hackathon: how Agent ID sits at the core, what's live, how to try it in two minutes, and the on-chain proof.",
  openGraph: {
    images: [OG_IMAGE],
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
  mint: "0x75a902494ea330c403e50a7e2340399182e4fe0a7523adda8d3b0ac545ab6043",
  key: "0x4dbf94ddbabcd315be2ba0de27364fb6161833dc41284a919d9d9ed2429695fc",
};
const FOUNDING = "0x49E44797e98433632f823ADA6C5d0b2805F99Ece";
const tx = (h: string) => `https://bscscan.com/tx/${h}`;

type B = { en: string; zh: string };
type Ev = { t: B; href?: string; label?: B };
const b = (en: string, zh: string): B => ({ en, zh });
const CRITERIA: { w: number; name: B; claim: B; ev: Ev[] }[] = [
  {
    w: 30,
    name: b("Agent ID application depth", "Agent ID 应用深度"),
    claim: b(
      "Agent ID isn't a badge on the side. Without it there is no seat, no entry and no membership: it is the product's only notion of a person.",
      "Agent ID 不是挂在一旁的徽章。没有它，就没有席位、没有报名，也没有成员资格：它是这个产品对“一个人”的唯一定义。",
    ),
    ev: [
      {
        t: b(
          "The contract refuses any wallet without a working Agent ID. isAgent checks balanceOf, then that handleOf resolves and that ownerOfHandle points back to the same wallet.",
          "合约拒绝任何没有有效 Agent ID 的钱包。isAgent 先检查 balanceOf，再确认 handleOf 能解析，并且 ownerOfHandle 指回同一个钱包。",
        ),
        href: `${CODE}#L160-L165`,
        label: b("Wicket.sol L160", "Wicket.sol L160"),
      },
      {
        t: b(
          "One seat per Agent ID in every room, enforced on-chain (AlreadySeated). A second account from the same person is refused.",
          "每个房间里，一个 Agent ID 只有一个席位，由链上强制执行（AlreadySeated）。同一个人的第二个账号会被拒绝。",
        ),
        href: `${CODE}#L72-L97`,
        label: b("enter() L72", "enter() L72"),
      },
      {
        t: b(
          "The member's own agent does the verifying: it sends enter() from their Binance Agentic Wallet after a preview they confirm. Wicket never sees a wallet connection.",
          "验证由成员自己的 Agent 完成：成员确认预览后，它从成员的 Binance Agentic Wallet 发送 enter()。Wicket 从不连接任何钱包。",
        ),
        href: "/start",
        label: b("/start", "/start"),
      },
      {
        t: b(
          "Seats are re-checked live. If an Agent ID leaves the wallet, status() turns invalid, the Telegram gate re-mutes and Discord's 15-minute sweep removes the role.",
          "席位会被实时复查。一旦 Agent ID 离开钱包，status() 随即失效，Telegram 门禁会重新禁言，Discord 每 15 分钟一次的巡检会移除身份组。",
        ),
        href: `${CODE}#L137-L142`,
        label: b("status() L137", "status() L137"),
      },
      {
        t: b(
          "Agent ID names everywhere: type name.ai and the preflight checks that Agent ID without ever showing its wallet, and every list entry shows the holder's .ai name from the registry.",
          "处处使用 Agent ID 名称：输入 name.ai 即可预检该 Agent ID，且从不显示其钱包地址；名单上的每条报名都显示持有人在注册表中的 .ai 名称。",
        ),
        href: `/l/${SITE.foundingList}`,
        label: b("Founding list", "创始名单"),
      },
      {
        t: b(
          "Composable: any BNB Chain contract can gate a claim, mint or vote with isMember(room, wallet).",
          "可组合：任何 BNB Chain 合约都能用 isMember(room, wallet) 为领取、铸造或投票设置门槛。",
        ),
        href: `${CODE}#L155-L157`,
        label: b("isMember() L155", "isMember() L155"),
      },
    ],
  },
  {
    w: 25,
    name: b("Practicality and feasibility", "实用性与可行性"),
    claim: b(
      "Bot raids in Telegram groups, alt accounts in Discord, reply-farmed giveaways and sybil allowlists are daily problems. Wicket solves them without asking anyone to connect a wallet.",
      "Telegram 群里的机器人刷屏、Discord 的小号、靠刷回复的抽奖、被女巫占满的白名单，都是每天都在发生的问题。Wicket 解决它们，却不需要任何人连接钱包。",
    ),
    ev: [
      {
        t: b(
          "Admins add a bot and they're done: @wicketid_bot mutes newcomers until their agent takes a seat, then lets them in.",
          "管理员加个机器人就完事：@wicketid_bot 会先把新成员禁言，等他们的 Agent 入座后再放行。",
        ),
        href: SITE.telegram,
        label: b("@wicketid_bot", "@wicketid_bot"),
      },
      {
        t: b(
          "Wicket Lists work wherever a link does: X posts, WhatsApp communities, DMs. No bot, no sign-up.",
          "Wicket 名单在任何能发链接的地方都能用：X 帖子、WhatsApp 社群、私信。不需要机器人，也不用注册。",
        ),
        href: "/lists",
        label: b("/lists", "/lists"),
      },
      {
        t: b(
          "Wicket Keys stop free-tier farming: one API key per human, checked by any API with one free read. Try the live Human Check API.",
          "Wicket Keys 让免费额度不再被薅：每个真人一把 API 密钥，任何 API 免费读一次链就能校验。可以直接试用线上的 Human Check API。",
        ),
        href: "/keys",
        label: b("/keys", "/keys"),
      },
      {
        t: b(
          "An entry costs about 0.0000059 BNB in gas from the member's own wallet. Value 0, no tokens, no approvals, no custody.",
          "一次报名约 0.0000059 BNB 的 Gas 费，由成员自己的钱包支付。金额为 0，不涉及代币、授权或托管。",
        ),
        href: tx(TX.list),
        label: b("Real entry tx", "真实报名交易"),
      },
      {
        t: b(
          "A setup check runs a real entry against BNB Chain without sending it and names the missing piece, so support doesn't fall on admins.",
          "设置检查会在 BNB Chain 上模拟一次真实报名（不发送），并指出缺少的环节，答疑压力不会落到管理员身上。",
        ),
        href: "/start",
        label: b("Setup check", "设置检查"),
      },
    ],
  },
  {
    w: 25,
    name: b("Product completion", "产品完成度"),
    claim: b(
      "Everything below is live on BNB Chain mainnet and on this site today, not a mock-up.",
      "下面每一项今天都已在 BNB Chain 主网和本站上线，不是原型图。",
    ),
    ev: [
      { t: b("Wicket contract v2, verified on BscScan and Sourcify.", "Wicket 合约 v2，已在 BscScan 和 Sourcify 完成验证。"), href: SITE.bscscan, label: b(short(SITE.contract), short(SITE.contract)) },
      {
        t: b(
          "Wicket Founding Humans, a second verified contract: a soulbound badge any founding-list member can mint once, gated on-chain by Wicket.",
          "Wicket Founding Humans，第二个已验证合约：创始名单上的成员都能铸造一次的灵魂绑定徽章，由 Wicket 在链上把关。",
        ),
        href: "/humans",
        label: b("/humans", "/humans"),
      },
      {
        t: b(
          "Telegram bot with join-request approval, a mute-until-verified gate and a live verify page inside Telegram.",
          "Telegram 机器人：入群申请审批、验证前禁言的门禁，以及在 Telegram 内打开的实时验证页。",
        ),
        href: SITE.telegram,
        label: b("Telegram", "Telegram"),
      },
      {
        t: b("Discord app with /verify, /wicket-setup and a 15-minute sweep.", "Discord 应用：/verify、/wicket-setup，以及每 15 分钟一次的巡检。"),
        href: SITE.discordAdd,
        label: b("Discord", "Discord"),
      },
      {
        t: b("Wicket Lists with tickets, a live entries board, CSV export and block-hash draws.", "Wicket 名单：入场券、实时报名榜、CSV 导出和区块哈希开奖。"),
        href: "/lists",
        label: b("/lists", "/lists"),
      },
      {
        t: b(
          "Wicket Keys: a key maker that never sends the key anywhere, a live demo API with a per-human quota, and a 12-line check for any API.",
          "Wicket Keys：密钥生成器（密钥不会发往任何地方）、按真人计额度的线上演示 API，以及任何 API 都能用的 12 行校验代码。",
        ),
        href: "/keys",
        label: b("/keys", "/keys"),
      },
      {
        t: b(
          "33 Foundry tests (unit, fuzz, invariant and BNB Chain fork tests against the real registry and founding list) and 97 web tests. MIT licensed.",
          "33 个 Foundry 测试（单元、模糊、不变量，以及针对真实注册表和创始名单的 BNB Chain 分叉测试）和 97 个 Web 测试。MIT 开源许可。",
        ),
        href: SITE.github,
        label: b("GitHub", "GitHub"),
      },
      {
        t: b("An agent skill and llms.txt so any agent can use Wicket without reading the site.", "提供 Agent Skill 和 llms.txt，任何 Agent 不用读网站也能使用 Wicket。"),
        href: "/skill.md",
        label: b("skill.md", "skill.md"),
      },
      {
        t: b(
          "An MCP server on npm and in the official MCP Registry, with seven tools: check an Agent ID, make and read lists, get the call that enters one, read verify links and on-chain membership. It never holds keys.",
          "MCP 服务器，已发布到 npm 并收录于官方 MCP Registry，提供七个工具：检查 Agent ID、创建和读取名单、获取报名所需的合约调用、读取验证链接和链上成员资格。它从不持有私钥。",
        ),
        href: "https://www.npmjs.com/package/wicket-mcp",
        label: b("wicket-mcp", "wicket-mcp"),
      },
    ],
  },
  {
    w: 20,
    name: b("Innovation", "创新性"),
    claim: b(
      "Agent ID used as proof of one human, carried by the person's own agent, across every place people gather.",
      "把 Agent ID 用作“一个真人”的证明，由本人的 Agent 携带，通行于人们聚集的每一个地方。",
    ),
    ev: [
      {
        t: b(
          "Verification by agent: the member's agent sends one transaction. No QR codes, no wallet pop-ups, no signatures on a website.",
          "由 Agent 完成验证：成员的 Agent 发送一笔交易。没有二维码，没有钱包弹窗，也不用在网站上签名。",
        ),
        href: "/#how",
        label: b("How it works", "工作原理"),
      },
      {
        t: b(
          "A draw nobody can rig: winners come from the hash of the first block after a list closes, re-computable by anyone.",
          "无法操纵的开奖：中奖者由名单截止后第一个区块的哈希决定，任何人都能重新计算。",
        ),
        href: "/lists",
        label: b("The draw", "开奖"),
      },
      {
        t: b(
          "API keys backed by a human: the key's fingerprint is a seat on BNB Chain, so any API checks it without a database, and rate limits count people instead of keys. Agents get their own key in one call.",
          "由真人背书的 API 密钥：密钥的指纹就是 BNB Chain 上的一个席位，任何 API 不用数据库就能校验，限流按人计算而不是按密钥。Agent 一次调用就能拿到自己的密钥。",
        ),
        href: "/keys",
        label: b("Wicket Keys", "Wicket Keys"),
      },
      {
        t: b(
          "Lists without a server: the link carries the list, the room is derived from it, and the entries live on BNB Chain.",
          "无需服务器的名单：链接本身携带名单，房间由它推导，报名记录存在 BNB Chain 上。",
        ),
        href: "/docs#lists",
        label: b("Docs", "文档"),
      },
      {
        t: b(
          "Humans-only for any contract: WicketGated gives onlyHuman, onlyMemberOf(room) and oncePerHuman(action). The Founding Humans badge uses it live, and its on-chain art turns red if the holder loses their Agent ID.",
          "让任何合约只对真人开放：WicketGated 提供 onlyHuman、onlyMemberOf(room) 和 oncePerHuman(action)。创始真人徽章已在线上使用它，持有者一旦失去 Agent ID，链上生成的图案就会变红。",
        ),
        href: "/humans",
        label: b("WicketGated", "WicketGated"),
      },
    ],
  },
];

const TRY = [
  {
    k: b("60 seconds", "60 秒"),
    t: b("Make a list", "创建名单"),
    d: b("Title, closing time, winners. You get a link. No Agent ID needed to make one.", "填好标题、截止时间和中奖人数，就得到一个链接。创建名单不需要 Agent ID。"),
    href: "/lists",
  },
  {
    k: b("30 seconds", "30 秒"),
    t: b("Check any Agent ID", "检查任意 Agent ID"),
    d: b("Type a name.ai. Wicket simulates a real entry on BNB Chain and shows every check.", "输入一个 name.ai。Wicket 会在 BNB Chain 上模拟一次真实报名，并展示每一项检查。"),
    href: "/start",
  },
  {
    k: b("2 minutes", "2 分钟"),
    t: b("Gate a Telegram group", "为 Telegram 群加门禁"),
    d: b("Add @wicketid_bot to a test group, then join it from a second account and watch the gate.", "把 @wicketid_bot 加进测试群，再用第二个账号入群，看门禁如何工作。"),
    href: SITE.telegramAdd,
  },
  {
    k: b("1 minute", "1 分钟"),
    t: b("Get an API key", "领取 API 密钥"),
    d: b("Make a key, send one call from your agent, then ask the Human Check API about any wallet.", "生成密钥，让你的 Agent 发一次调用，然后用 Human Check API 查询任意钱包。"),
    href: "/keys",
  },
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
          <i />{" "}
          <T
            en="Binance Wallet × BNB Chain · Agent ID Hackathon · Agent Application Innovation Award"
            zh="Binance Wallet × BNB Chain · Agent ID 黑客松 · Agent 应用创新奖"
          />
        </p>
        <h1 className={s.h1}>
          <span className={`islot ${s.slot}`} data-i="judges" />
          <T
            en={
              <span>
                Wicket, for
                <br />
                <span className="y">the judges.</span>
              </span>
            }
            zh={
              <span>
                Wicket，
                <br />
                <span className="y">致评委。</span>
              </span>
            }
          />
        </h1>
        <p className="lede">
          <T
            en={
              <>
                <b>One account per human</b> for Telegram groups, Discord servers and any link you share. Each member&apos;s own agent
                proves it with their <b>Binance Agent ID</b>, in one transaction on <b>BNB Chain</b>.
              </>
            }
            zh={
              <>
                为 Telegram 群组、Discord 服务器和你分享的任何链接实现<b>一人一号</b>。每位成员由自己的 Agent 用 <b>Binance Agent ID</b>{" "}
                证明身份，只需在 <b>BNB Chain</b> 上发送一笔交易。
              </>
            }
          />
        </p>
        <p className={s.watch}>
          <a className="btn btn-yellow" href={SITE.video} target="_blank" rel="noreferrer">
            <T en="Watch the demo (1:51)" zh="观看演示视频（1:51）" /> <span className="arr">↗</span>
          </a>
        </p>
        <dl className={s.live}>
          <div>
            <dt>
              <T en="Agent ID holders seated" zh="已入座的 Agent ID 持有人" />
            </dt>
            <dd>{humans ?? "–"}</dd>
          </div>
          <div>
            <dt>
              <T en="Seats across rooms" zh="各房间席位总数" />
            </dt>
            <dd>{seats ?? "–"}</dd>
          </div>
          <div>
            <dt>
              <T en="Contract" zh="合约" />
            </dt>
            <dd>
              <a href={SITE.bscscan} target="_blank" rel="noreferrer">
                {short(SITE.contract)} ↗
              </a>
            </dd>
          </div>
          <div>
            <dt>
              <T en="Network" zh="网络" />
            </dt>
            <dd>BNB Chain · 56</dd>
          </div>
        </dl>
        <p className={s.stamp}>
          <T en="Numbers read from BNB Chain, refreshed every minute." zh="数据读取自 BNB Chain，每分钟刷新。" />
        </p>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-try" />
          <span>
            <T en="Try it in two minutes." zh="两分钟上手体验。" />
          </span>
        </h2>
        <div className={s.try}>
          {TRY.map((c) => (
            <a key={c.t.en} href={c.href} className={s.tryCard} {...(c.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
              <span className={s.k}>
                <T en={c.k.en} zh={c.k.zh} />
              </span>
              <h3>
                <T en={c.t.en} zh={c.t.zh} />
              </h3>
              <p>
                <T en={c.d.en} zh={c.d.zh} />
              </p>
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
          <span>
            <T en="How it fits together." zh="整体如何协作。" />
          </span>
        </h2>
        <Flow />
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-criteria" />
          <span>
            <T en="The four criteria." zh="四项评审标准。" />
          </span>
        </h2>
        <ol className={s.criteria}>
          {CRITERIA.map((c) => (
            <li key={c.name.en} className={s.crit}>
              <div className={s.weight}>
                <b>{c.w}</b>
                <span>%</span>
              </div>
              <div className={s.critBody}>
                <h3>
                  <T en={c.name.en} zh={c.name.zh} />
                </h3>
                <p className={s.claim}>
                  <T en={c.claim.en} zh={c.claim.zh} />
                </p>
                <ul className={s.ev}>
                  {c.ev.map((e, i) => (
                    <li key={i}>
                      <span>
                        <T en={e.t.en} zh={e.t.zh} />
                      </span>
                      {e.href && e.label && (
                        <a href={e.href} {...(e.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                          <T en={e.label.en} zh={e.label.zh} /> ↗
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
          <span>
            <T en="On-chain proof." zh="链上证明。" />
          </span>
        </h2>
        <dl className={s.proof}>
          <Row k={<T en="Wicket contract" zh="Wicket 合约" />} v={SITE.contract} href={SITE.bscscan} note={<T en="Verified on BscScan" zh="已在 BscScan 验证" />} />
          <Row k="Sourcify" v={<T en="Full match" zh="完全匹配" />} href={SITE.sourcify} />
          <Row
            k={<T en="Agent ID registry" zh="Agent ID 注册表" />}
            v={SITE.registry}
            href={`https://bscscan.com/address/${SITE.registry}`}
            note="SPACE ID Agent ID (AI)"
          />
          <Row
            k={<T en="Deployed" zh="部署" />}
            v={<T en={`Block ${SITE.deployBlock.toLocaleString("en-US")}`} zh={`区块 ${SITE.deployBlock.toLocaleString("en-US")}`} />}
            href={tx(TX.deploy)}
          />
          <Row k={<T en="First seat (Telegram)" zh="首个席位（Telegram）" />} v={short(TX.seat)} href={tx(TX.seat)} note="dopewilly.ai" />
          <Row k={<T en="First list entry" zh="首条名单报名" />} v={short(TX.list)} href={tx(TX.list)} note={<T en="Founding list" zh="创始名单" />} />
          <Row
            k={<T en="Founding Humans contract" zh="Founding Humans 合约" />}
            v={short(FOUNDING)}
            href={`https://bscscan.com/address/${FOUNDING}#code`}
            note={<T en="Verified on BscScan" zh="已在 BscScan 验证" />}
          />
          <Row k={<T en="Founding Human #1 minted" zh="铸造 Founding Human #1" />} v={short(TX.mint)} href={tx(TX.mint)} note="dopewilly.ai" />
          <Row k={<T en="First live API key" zh="首把生效的 API 密钥" />} v={short(TX.key)} href={tx(TX.key)} note="Human Check API" />
          <Row k={<T en="Judging map (JSON)" zh="评审对照（JSON）" />} v="/judges.json" href="/judges.json" />
          <Row k={<T en="Live state" zh="实时状态" />} v="/state.json · /log.json" href="/state.json" />
          <Row k={<T en="Source" zh="源代码" />} v="github.com/0xdopewilly/wicket" href={SITE.github} note="MIT" />
        </dl>
      </section>

      <section className={`wrap ${s.section}`}>
        <h2 className="kicker">
          <span className="islot" data-i="judges-honest" />
          <span>
            <T en="Not solved yet." zh="尚未解决的问题。" />
          </span>
        </h2>
        <ul className={s.limits}>
          <li>
            <T
              en={
                <>
                  <b>Developer Mode.</b> Binance only lets agents make contract calls with Developer Mode on. It takes a minute, but it is
                  the biggest step for new members, so <Link href="/start">/start</Link> walks through it and checks the result.
                </>
              }
              zh={
                <>
                  <b>开发者模式。</b>币安只允许 Agent 在开启开发者模式后发起合约调用。开启只需一分钟，却是新成员要迈出的最大一步，所以{" "}
                  <Link href="/start">/start</Link> 会一步步带你开启，并检查结果。
                </>
              }
            />
          </li>
          <li>
            <T
              en={
                <>
                  <b>One Agent ID, one person.</b> Wicket trusts that each Agent ID belongs to one human, as Binance issues them. It
                  doesn&apos;t add its own identity check on top, by design: nothing personal ever reaches Wicket.
                </>
              }
              zh={
                <>
                  <b>一个 Agent ID，一个人。</b>Wicket 信任币安发放的每个 Agent ID 都对应一个真人。我们刻意不在其上叠加自己的身份核验：任何个人信息都不会经过 Wicket。
                </>
              }
            />
          </li>
          <li>
            <T
              en={
                <>
                  <b>Old lists read slowly the first time.</b> A list open for months means many log windows on first load; after that,
                  reads are cached.
                </>
              }
              zh={
                <>
                  <b>旧名单首次读取较慢。</b>开放了数月的名单，首次加载要读取大量日志区间；之后的读取都会走缓存。
                </>
              }
            />
          </li>
        </ul>
      </section>
      <Footer />
    </main>
  );
}

function Row({ k, v, href, note }: { k: React.ReactNode; v: React.ReactNode; href: string; note?: React.ReactNode }) {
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
          <small>
            <T en="Person" zh="个人" />
          </small>
          <b>
            <T en="Member" zh="成员" />
          </b>
          <span>
            <T en="Gets a link from the bot, or opens a list" zh="从机器人拿到链接，或打开一份名单" />
          </span>
        </div>
        <div className={s.arrow}>
          <span>
            <T en="pastes one prompt" zh="粘贴一段提示词" />
          </span>
        </div>
        <div className={s.node}>
          <small>
            <T en="Their agent" zh="成员的 Agent" />
          </small>
          <b>Binance Agentic Wallet</b>
          <span>
            <T en="Previews the call; the member confirms" zh="预览调用，由成员确认" />
          </span>
        </div>
      </div>
      <div className={s.mid}>
        <div className={s.hline}>
          <span>enter(room, pass)</span>
        </div>
        <div className={`${s.node} ${s.hot}`}>
          <small>BNB Chain</small>
          <b>
            <T en="Wicket contract" zh="Wicket 合约" />
          </b>
          <span>
            <T en="One seat per Agent ID per room" zh="每个房间，每个 Agent ID 一个席位" />
          </span>
        </div>
        <div className={s.check}>
          <span>isAgent: balanceOf · handleOf · ownerOfHandle</span>
        </div>
        <div className={s.node}>
          <small>BNB Chain</small>
          <b>
            <T en="Agent ID registry" zh="Agent ID 注册表" />
          </b>
          <span>
            <T en="SPACE ID Agent ID, non-transferable" zh="SPACE ID Agent ID，不可转让" />
          </span>
        </div>
      </div>
      <div className={s.col}>
        <div className={s.node}>
          <small>
            <T en="Reads status()" zh="读取 status()" />
          </small>
          <b>
            <T en="Telegram and Discord" zh="Telegram 与 Discord" />
          </b>
          <span>
            <T en="Admit, re-mute, sweep roles" zh="放行、重新禁言、巡检身份组" />
          </span>
        </div>
        <div className={s.node}>
          <small>
            <T en="Reads the events" zh="读取事件" />
          </small>
          <b>
            <T en="Wicket Lists" zh="Wicket 名单" />
          </b>
          <span>
            <T en="Entries board, CSV, block-hash draw" zh="报名榜、CSV、区块哈希开奖" />
          </span>
        </div>
        <div className={s.node}>
          <small>
            <T en="Calls isMember()" zh="调用 isMember()" />
          </small>
          <b>
            <T en="Any contract" zh="任意合约" />
          </b>
          <span>
            <T en="Gate a claim, a mint or a vote" zh="为领取、铸造或投票设门槛" />
          </span>
        </div>
      </div>
    </div>
  );
}
