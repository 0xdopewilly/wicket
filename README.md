# Wicket

![Wicket: one per human, proven by Binance Agent ID](docs/img/banner.png)

[![Wicket: verified humans on BNB Chain](https://getwicket.vercel.app/badge/wicket/humans.svg)](https://getwicket.vercel.app) [![Human Check API keys](https://getwicket.vercel.app/badge/key/human-check.svg)](https://getwicket.vercel.app/keys)

**One per human, proven by a Binance Agent ID on BNB Chain.** One account per chat, one entry per list, one API
key per API, one claim per contract.

A Binance Agent ID is one per Binance user, can't be transferred, and lives on BNB Chain where any contract can
read it. Wicket turns it into a **seat**: one seat per Agent ID per room, held in one public contract. The person's
own AI agent takes the seat with one transaction from their Binance Agentic Wallet. Nobody connects a wallet to a
website, and nobody hands over an identity.

Everything below runs on that one contract, live on BNB Chain mainnet.

| | For | "One per human" means | Try it |
|---|---|---|---|
| **Chats** | Telegram groups, Discord servers | one account per human; the rest stay muted or never get the role | [@wicketid_bot](https://t.me/wicketid_bot), [Discord app](https://discord.com/oauth2/authorize?client_id=1577701457312878722&scope=bot+applications.commands&permissions=268454912) |
| **Lists** | anywhere a link goes: X giveaways, WhatsApp, allowlists | one entry per human, with a winner draw nobody can rig | [/lists](https://getwicket.vercel.app/lists) |
| **Keys** | APIs, free tiers, faucets, AI agents | one live API key per human per API | [/keys](https://getwicket.vercel.app/keys) |
| **WicketGated** | any smart contract on BNB Chain | `onlyHuman`, `onlyMemberOf(room)`, `oncePerHuman(action)` | [/humans](https://getwicket.vercel.app/humans) |
| **Badges** | websites, READMEs, community pages | a live count of verified humans, read from the chain | the two at the top of this file |
| **My Wicket** | every holder | sign in with your Agent ID (your agent signs, no gas) and see your seats, API keys and badge | [/me](https://getwicket.vercel.app/me) |

## For judges (and judging agents)

Every claim below can be checked from public sources in a few minutes. The same map is on
https://getwicket.vercel.app/judges (with live chain stats) and, for agents, as JSON at
https://getwicket.vercel.app/judges.json.

| Criterion (weight) | What Wicket does | Check it |
|---|---|---|
| **Agent ID depth (30%)** | The Agent ID is the product, not a login skin. On every entry the contract asks Binance's registry two things: does this wallet hold an Agent ID, and does that name point back to this same wallet (`isAgent`). One seat per Agent ID per room. Every read (`check`, `isMember`) asks the registry again, so a seat stops counting the moment its Agent ID is lost, and the Founding Humans art turns red. Holders do everything through their own agent and Binance Agentic Wallet (preview, then confirm), and sign in to My Wicket with an EIP-712 signature from that same wallet. | [`isAgent`](https://github.com/0xdopewilly/wicket/blob/main/contracts/src/Wicket.sol#L160-L165), [`enter`](https://github.com/0xdopewilly/wicket/blob/main/contracts/src/Wicket.sol#L72), [`check`](https://github.com/0xdopewilly/wicket/blob/main/contracts/src/Wicket.sol#L130), [WicketGated modifiers](https://github.com/0xdopewilly/wicket/blob/main/contracts/src/WicketGated.sol#L43-L58), [badge colour](https://github.com/0xdopewilly/wicket/blob/main/contracts/src/FoundingHumans.sol#L119) |
| **Practicality (25%)** | One seat, five working uses: Telegram and Discord gating (live bot and app), Wicket Lists (one entry per human, fair draw), Wicket Keys (one API key per human per API), WicketGated (one-line Solidity modifiers) and live README badges. Plus the My Wicket dashboard, an agent skill, an MCP server on npm and the official MCP Registry, and English and 简体中文 everywhere. A seat costs about 0.00001 BNB in gas, and nobody connects a wallet to a website. | [@wicketid_bot](https://t.me/wicketid_bot), [/lists](https://getwicket.vercel.app/lists), [/keys](https://getwicket.vercel.app/keys), [/humans](https://getwicket.vercel.app/humans), [/me](https://getwicket.vercel.app/me), `npx -y wicket-mcp` |
| **Completion (25%)** | Live on BNB Chain mainnet. Two contracts, both verified on BscScan and Sourcify, with no owner, admin, upgrade or fee. 33 contract tests (fuzz, invariant, BNB Chain fork against the real registry), 97 web tests and an MCP smoke test. Real mainnet use: deploys, chat seat, list entries, Founding Human #1, the first live API key. 1:51 demo video. | [Real use on mainnet](#real-use-on-mainnet), [Tests](#tests), [video](https://youtu.be/gPr0UrvCyMc) |
| **Innovation (20%)** | Agent ID becomes a reusable "one per human" primitive (the seat) that any chat, list, API or contract reads with one free call. Chat seats store only HMAC tags, so nobody can link a Telegram or Discord account to a wallet. API keys are limited to one per human with no database: the chain holds only the key's hash. | [The seat](#the-seat-one-contract-under-everything), [Privacy and safety](#privacy-and-safety) |

**Rules checklist**

| Rule | Status |
|---|---|
| Smart contract on BNB Chain, verified on BscScan, open source | Yes: two contracts (links below), MIT licence |
| Product live | Yes: https://getwicket.vercel.app, bot [@wicketid_bot](https://t.me/wicketid_bot) |
| No QR-code or pairing-code login on a third-party site | Yes: the site never asks for a wallet. The holder's agent sends the transaction or signs the message |
| No confirmation bypass | Yes: every prompt Wicket hands an agent ends with "Preview it and show me the result first" |
| No automatic transfers or unlimited approvals | Yes: both contracts are non-payable, hold no tokens and approve nothing |
| Owner permissions disclosed | There are none: no owner, admin, upgrade, pause, fee or withdraw function |
| No "Binance" or "BNB" in the product name | Yes: the product is called Wicket |
| No seed-phrase, private-key or credential collection | Yes: API keys are made in the browser and only their hash goes on-chain |
| No token, no promised returns, no trading | Yes: Wicket has no token |
| Agent ID never becomes a "look up wallets by name" tool | Yes: typing someone's `.ai` name never returns their wallet or balance (see [Privacy and safety](#privacy-and-safety)) |

**Verify in one minute**

```bash
curl -s https://getwicket.vercel.app/state.json     # live holder and seat counts, read from the contract
cast call 0xf455725efd0DfcD4FbBf97CD756850e2168E4A10 "isAgent(address)(bool)" \
  0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2 --rpc-url https://bsc-dataseed.bnbchain.org      # true
cast call 0x49E44797e98433632f823ADA6C5d0b2805F99Ece "totalSupply()(uint256)" \
  --rpc-url https://bsc-dataseed.bnbchain.org                                                  # Founding Humans minted
```

## Links

- **Demo video (1:51):** https://youtu.be/gPr0UrvCyMc
- **Site** (English and 简体中文, add `?lang=zh` to any link): https://getwicket.vercel.app
- **For judges** (each claim next to its proof): https://getwicket.vercel.app/judges
- **Get started** (claim an Agent ID, turn on Developer Mode, check your wallet): https://getwicket.vercel.app/start
- **Docs:** https://getwicket.vercel.app/docs
- **Telegram bot:** https://t.me/wicketid_bot
- **Discord app:** [add to a server](https://discord.com/oauth2/authorize?client_id=1577701457312878722&scope=bot+applications.commands&permissions=268454912)
- **Wicket Lists:** https://getwicket.vercel.app/lists
- **Wicket Keys + Human Check API:** https://getwicket.vercel.app/keys
- **Founding Humans + WicketGated:** https://getwicket.vercel.app/humans
- **My Wicket** (your dashboard; sign in with your Agent ID): https://getwicket.vercel.app/me
- **Agent skill:** `npx skills add 0xdopewilly/wicket` (or read https://getwicket.vercel.app/skill.md)
- **MCP server:** `npx -y wicket-mcp` ([npm](https://www.npmjs.com/package/wicket-mcp), official MCP Registry
  `io.github.0xdopewilly/wicket-mcp`, source in [mcp/](mcp))
- **For LLMs:** https://getwicket.vercel.app/llms.txt

### On BNB Chain (chain id 56)

| Contract | Address | |
|---|---|---|
| Wicket v2 | [`0xf455725efd0DfcD4FbBf97CD756850e2168E4A10`](https://bscscan.com/address/0xf455725efd0DfcD4FbBf97CD756850e2168E4A10#code) | verified on BscScan and [Sourcify](https://repo.sourcify.dev/56/0xf455725efd0DfcD4FbBf97CD756850e2168E4A10), block 137021171 |
| Wicket Founding Humans | [`0x49E44797e98433632f823ADA6C5d0b2805F99Ece`](https://bscscan.com/address/0x49E44797e98433632f823ADA6C5d0b2805F99Ece#code) | verified on BscScan and [Sourcify](https://repo.sourcify.dev/56/0x49E44797e98433632f823ADA6C5d0b2805F99Ece), block 138222635 |
| Binance Agent ID registry | [`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`](https://bscscan.com/address/0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F) | Binance's; Wicket only reads it |
| Wicket v1 (superseded) | `0x41500a1d0eE72f7b1BA28f05251b0B39c6F4ED02` | see [deployments/bsc.json](deployments/bsc.json) |

Live numbers come straight from the contract: the badges above, https://getwicket.vercel.app/state.json, and
the full seat log at https://getwicket.vercel.app/log.json.

### Real use on mainnet

Every flow below was done for real on BNB Chain by an Agent ID holder's own agent (Binance Agentic Wallet,
Developer Mode), each after the holder confirmed the preview. Gas per call is about 0.00001 BNB.

| What | Who | Transaction |
|---|---|---|
| Wicket v2 deployed | deployer | [`0x871cad80…e547`](https://bscscan.com/tx/0x871cad805c3793f042ba6677ae7e80ba21c9cc4ce0db2a5f1d6cb1bf2039e547) |
| Seat in a Telegram group (Wicket Lounge) | dopewilly.ai | [`0x37596d64…07e4`](https://bscscan.com/tx/0x37596d6476cc044f45cfe219f41d8d156a36a5407c8dcab808f29e3e1cad07e4) |
| Entry on the founding list (a Wicket List) | dopewilly.ai | [`0x23cf631d…5660`](https://bscscan.com/tx/0x23cf631df0f68af085c48cc71ad05ca7ada252a280c6e67ffbc3bdd5273f5660) |
| Entry on the founding list | ikwuoz.ai | [`0x03d9450a…2e0b`](https://bscscan.com/tx/0x03d9450a81df8a4362f03253f877bfe7a8c47b87fef4011917410615ef432e0b) |
| Wicket Founding Humans deployed | deployer | [`0x19832830…46b5`](https://bscscan.com/tx/0x1983283050a6c10be47c5656ac9fceb460cc390015bc23bafbb1a1353d4b46b5) |
| Founding Human **#1** minted (gated by WicketGated) | dopewilly.ai | [`0x75a90249…6043`](https://bscscan.com/tx/0x75a902494ea330c403e50a7e2340399182e4fe0a7523adda8d3b0ac545ab6043) |
| First Wicket key turned on (Human Check API) | dopewilly.ai | [`0x4dbf94dd…95fc`](https://bscscan.com/tx/0x4dbf94ddbabcd315be2ba0de27364fb6161833dc41284a919d9d9ed2429695fc) |
| Signed in to My Wicket (EIP-712, no transaction) | dopewilly.ai | signature checked by `/api/me/session` |

Built for the Binance Wallet × BNB Chain Agent ID Hackathon.

## Why

Crypto communities are run over by bots, sock puppets and airdrop farms. Captcha bots stop scripts, not people
with fifty accounts. Free API tiers and faucets get farmed the same way, and an AI agent can make a thousand
accounts a minute. What everyone actually wants is a cheap proof that each account, entry or key is a different
person, without collecting anyone's wallet, phone number or identity.

A Binance Agent ID is that proof. Each Binance user can claim exactly one, it can't be transferred or sold, and it
lives on BNB Chain where any contract can check it. Wicket makes it usable everywhere: in a chat, behind a link,
in an API and inside another contract.

## How Agent ID is used

| Agent ID property | What Wicket does with it |
|---|---|
| One per person | One seat per Agent ID per room: one account per community, one entry per list, one live key per API |
| Non-transferable | A seat, a key or a badge can't be bought, sold or rented |
| On-chain on BNB Chain | The contract checks `balanceOf` and the `handleOf` → `ownerOfHandle` round trip on every seat and every check |
| Belongs to an Agentic Wallet | The member's own agent does the verification; nobody connects a wallet to a website |
| Composable | `isMember(room, wallet)` and `isAgent(wallet)` let any contract be humans-only (see WicketGated) |
| Names | Wicket resolves `name.ai` to a wallet for preflight checks, and shows list entries and badges by their Agent ID name |
| Signs messages | The holder signs in to My Wicket with an EIP-712 signature from their own agent wallet: no password, no wallet connection |
| Can be lost | If a wallet stops holding its Agent ID, every seat, key and check on it stops counting at once, and its Founding Human badge turns red |

Every community, list, API and contract that adds Wicket gives its people a reason to claim an Agent ID.

## The seat: one contract under everything

```
enter(room, pass)    take a seat: one per Agent ID per room, one Agent ID per pass
check(room, pass)    -> (holder, valid)     valid re-checks the Agent ID live
isMember(room, who)  -> bool                for other contracts
```

- A **room** is a 32-byte tag for a place: a Telegram group, a Discord server, a list or an API.
- A **pass** is a 32-byte tag for the thing being let in: a chat account, a list ticket or an API key.
- The contract refuses a second seat for the same Agent ID in a room (`AlreadySeated`), a second Agent ID on the
  same pass (`PassTaken`), and any wallet without a working Agent ID (`NoAgentID`).
- `leave(room)` gives a seat up. The contract remembers every pass that ever held a seat, so an account that lost
  its seat can be told apart from one that never had one.

The full function list is under [Contracts](#contracts).

## Chats: Telegram and Discord

1. **Join.** Someone joins a Telegram group that uses Wicket (the bot mutes them and posts a "Verify with
   Agent ID" button), or presses "Verify with Agent ID" on a Discord server's Wicket panel.
2. **Ticket.** Wicket privately sends an instruction for the member's agent: call `enter(room, pass)` on the
   Wicket contract. `room` and `pass` are HMAC tags derived from the community and the account.
3. **Agent.** The member pastes it to Binance AI Pro or their own agent with the Agentic Wallet skill. The agent
   previews the call, the member confirms, and the Agentic Wallet sends it (Developer Mode on).
4. **Seat.** The contract checks the sender holds an Agent ID and that the `.ai` handle resolves back to it, then
   records the seat. It refuses a second seat for the same Agent ID in that community, and a second Agent ID
   for the same account.
5. **In.** The member taps "Check my seat". Wicket reads the seat from BNB Chain and unmutes them on Telegram,
   or gives them the **Wicket Verified** role on Discord.

### Keeping it one account per human

A seat can move: the holder calls `leave(room)` and verifies another account. The old account must not keep
its access, or one human could verify fifty accounts one after another. Wicket closes that without a database:

- The contract remembers every pass that ever held a seat (`status(room, pass) → (holder, valid, wasUsed)`).
- **Telegram:** when an account speaks, the bot reads its status (cached for 3 minutes). `wasUsed && !valid`
  means it was verified once and lost its seat: the message is deleted and the account muted until it verifies
  again. Members from before Wicket was added are never touched.
- **Discord:** every 15 minutes a scheduled job ([workflow](.github/workflows/discord-sweep.yml)) re-checks
  every role holder with `checkMany(room, passes)` and takes the role back where the seat is gone.
- If BNB Chain can't be read, Wicket does nothing; it never punishes a member for an RPC outage.
- If a seat's wallet loses its Agent ID (or the member moves it to a new wallet), the seat stops counting, and
  the member's new wallet can take the same account's seat over with the same instruction.

### Approve-only mode (Telegram)

Groups that turn on **Approve new members** never let unverified people in at all: Wicket DMs each requester
the agent instruction and approves the request once the seat exists. Seat holders are approved instantly.

### Live verify page

The member's instruction comes with a personal, signed link (`/v/<token>`, a Telegram Mini App inside Telegram).
The page shows the exact prompt to paste into the agent, can dry-run it first (resolve `name.ai`, simulate
`enter()` from that wallet, check gas), and watches BNB Chain: the moment the seat lands it lets the member in
(unmuted, join request approved, or Discord role) with no extra tap. It decides from the member's real state in the
chat, so reloading never repeats anything.

### Commands

| Where | Command | What it does |
|---|---|---|
| Telegram | `/verify` | Sends the member their agent instruction and verify link |
| Telegram | `/wicket` | The group's verified count and its live badge |
| Discord | `/wicket-setup` | Creates **Wicket Verified** and posts the verify panel |
| Discord | `/verify` | Same as the panel button, from any channel |
| Discord | `/wicket` | The server's verified count and its live badge |

### Add Wicket to a community

**Telegram**
1. Add [@wicketid_bot](https://t.me/wicketid_bot) to the group.
2. Make it an admin with the **Ban users** permission (plus **Delete messages** and **Invite users**). It replies "Wicket is on".
3. New members are gated from then on. Existing members can verify with `/verify`. `/wicket` shows the count.
4. Optional: turn on **Approve new members** for approve-only mode.

**Discord**
1. [Add the app](https://discord.com/oauth2/authorize?client_id=1577701457312878722&scope=bot+applications.commands&permissions=268454912) (Manage Roles, View Channels, Send Messages, Embed Links).
2. In the channel newcomers can see, run `/wicket-setup`. It creates **Wicket Verified** and posts the verify panel.
3. Give your other channels to **Wicket Verified** and hide them from @everyone. `/verify` and `/wicket` work anywhere.

## Wicket Lists: one entry per human

A list works anywhere a link can go: an X giveaway, a WhatsApp community, an allowlist, a sign-up. There is no bot
and no database: the list's title, closing time and number of winners live in its id, and its entries live on BNB
Chain in the same contract.

- **Make one** at https://getwicket.vercel.app/lists, or `POST /api/lists` with `{title, closes?, winners?}`.
- **Room:** `keccak256("wicket:list:v1:" + id)`. Public on purpose, so any contract can call `isMember(room, wallet)`.
- **Entry:** a ticket is a pass with an optional handle in its first bytes and 16 random bytes after, so nobody can
  take someone else's pass first. The entrant's agent calls `enter(room, pass)`; the contract seats one pass per
  Agent ID per room. Entries show the entrant's Agent ID name, read from the registry.
- **Draw:** the pool is every entry before the first block after closing time, in (block, log index) order. The seed
  is `keccak256(blockHash ‖ room)` of that block, and winner `i` is removed from the pool at
  `keccak256(seed ‖ i) mod pool.length`. Anyone can re-run it from the CSV export and the block hash.
- **Safety:** the instruction an entrant gives their agent never contains the list's title or any other text from
  the list's creator, so a list can't smuggle instructions into someone's agent.
- **Founding list:** Wicket's own list, [Wicket founding humans](https://getwicket.vercel.app/l/MXwyOWw2Y298MHwwfGpybmZjd3UzfFdpY2tldCBmb3VuZGluZyBodW1hbnM),
  is live on the home page and is the gate for the Founding Humans badge.

## Wicket Keys: one API key per human

![The Wicket Keys page: make a key in the browser, your agent turns it on](docs/img/keys.png)

Free tiers, trials and faucets get farmed by people who make endless keys, and an agent can make a thousand a
minute. A Wicket key only works while its owner holds a seat for it, and a seat needs an Agent ID. It uses the same
contract, so there is nothing new to deploy, nothing to sign up for, and no database on either side.

| Piece | Value |
|---|---|
| Service | The API picks its own name, ideally its domain: lowercase letters, digits, `.` and `-`, up to 48 |
| Room | `keccak256("wicket:keys:v1:" + service)` |
| Key | `wk_<service>_<32 random hex>`, made on the owner's device |
| Pass | `keccak256("wicket:key:v1:" + key)`. Only the pass goes on chain: a fingerprint of the key, never the key |
| Turn on | The owner's agent calls `enter(room, pass)`. One seat per Agent ID per room = one live key per human per API |
| Turn off | `leave(room)`. A leaked key dies everywhere at once, and the owner can turn a new one on |
| Check | `check(room, pass)` → `(holder, valid)`: one free `eth_call`, no call to Wicket |

A key is **pending** (made, not on yet), **live**, **revoked** (turned off by its owner) or **lost** (the wallet
behind it no longer holds an Agent ID). Rate-limit by `holder`, not by key: the holder is the person, so swapping
keys never buys more calls.

### Check a key in your API

The whole integration, in TypeScript with [viem](https://viem.sh) (also exported from
[web/lib/wicket/keys.ts](web/lib/wicket/keys.ts)):

```ts
import { createPublicClient, http, keccak256, parseAbi, toBytes } from "viem";
import { bsc } from "viem/chains";

const WICKET = "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10";
const SERVICE = "api.example.com"; // your API's name: pick it, no sign-up
const abi = parseAbi(["function check(bytes32 room, bytes32 pass) view returns (address holder, bool valid)"]);
const bnb = createPublicClient({ chain: bsc, transport: http() });

/** The human behind a Wicket key, or null. Rate-limit by this address, not by key. */
export async function wicketHuman(key: string) {
  if (!key.startsWith(`wk_${SERVICE}_`)) return null;
  const room = keccak256(toBytes(`wicket:keys:v1:${SERVICE}`));
  const pass = keccak256(toBytes(`wicket:key:v1:${key}`));
  const [holder, valid] = await bnb.readContract({ address: WICKET, abi, functionName: "check", args: [room, pass] });
  return valid ? holder : null;
}
```

### Live demo: the Human Check API

`GET https://getwicket.vercel.app/api/human?who=<name.ai | wallet>` with `Authorization: Bearer wk_human-check_...`
answers "is this wallet a unique human?": its Agent ID name, whether that Agent ID is valid, and how many Wicket
seats it holds. It allows 30 calls a minute **per human**, whichever key they use.

| Status | `code` | Meaning |
|---|---|---|
| 200 | | `{who, wallet, name, agentId, human, wicket: {everSeated, seatsNow}, note, caller}` |
| 400 | `bad-input` | `who` is not an Agent ID name or a wallet |
| 401 | `no-key`, `wrong-service` | No Wicket key, or a key made for another API |
| 403 | `key-pending`, `key-revoked`, `key-lost` | The key isn't on, was turned off, or its wallet lost its Agent ID |
| 429 | `per-human-limit` | 30 calls a minute per human; a new key doesn't reset it |

```bash
curl -H "Authorization: Bearer wk_human-check_<32 hex>" "https://getwicket.vercel.app/api/human?who=ikwuoz.ai"
# {"who":"ikwuoz.ai","name":"ikwuoz.ai","agentId":true,"human":true,
#  "wicket":{"everSeated":true,"seatsNow":1},"caller":{"name":"dopewilly.ai","callsLeftThisMinute":29}, ...}
```

Get a key at https://getwicket.vercel.app/keys (it's made in your browser and only its fingerprint is sent), or
from an agent:

| Endpoint | Body | Returns |
|---|---|---|
| `GET /api/keys/new?service=<name>` | | `{key, room, pass, to, calldata, prompt, off}`; nothing is stored |
| `POST /api/keys/ticket` | `{service, pass}` | `{room, to, calldata, prompt, off}` for a key made elsewhere; the key is never sent |
| `POST /api/keys/check` | `{key}`, or `Authorization: Bearer <key>` | The key's state and holder |
| `POST /api/keys/preflight` | `{who, service, pass}` | Resolves `name.ai`, simulates `enter()` from that wallet, checks gas |

## WicketGated: humans-only for any contract

[`contracts/src/WicketGated.sol`](contracts/src/WicketGated.sol) (MIT) is a small abstract contract any project on
BNB Chain can copy and inherit:

| Modifier | The caller |
|---|---|
| `onlyHuman` | holds a working Binance Agent ID, checked live on every call |
| `onlyMemberOf(room)` | is a verified member of a Wicket room: a Telegram group, Discord server, Wicket List or key room |
| `oncePerHuman(action)` | hasn't done `action` before; an Agent ID lives in one wallet and can't move, so once per wallet is once per human |

It reverts with `NotHuman(who)`, `NotMember(room, who)` or `AlreadyDone(action, who)`, and `done(action, who)` is
public so a frontend can ask first.

```solidity
// copy contracts/src/WicketGated.sol from github.com/0xdopewilly/wicket (MIT)
import {WicketGated, IWicket} from "./WicketGated.sol";

contract Drop is WicketGated {
    // keccak256("wicket:list:v1:" + your Wicket List id), or any room
    bytes32 constant LIST = 0x2e164d707aa7006f3cef0467549662f4aa8e6e701df65e867b3b68fdec996e8e;

    constructor() WicketGated(IWicket(0xf455725efd0DfcD4FbBf97CD756850e2168E4A10)) {}

    // only people on the list, once each
    function claim() external onlyMemberOf(LIST) oncePerHuman("claim") {
        // ...
    }

    // any Agent ID holder, checked live
    function vote(uint8 option) external onlyHuman oncePerHuman("vote") {
        // ...
    }
}
```

### Live example: Wicket Founding Humans

![Founding Humans: check you're on the list, hand your agent one call, see the badge on the wall](docs/img/humans.png)

[`0x49E44797e98433632f823ADA6C5d0b2805F99Ece`](https://bscscan.com/address/0x49E44797e98433632f823ADA6C5d0b2805F99Ece#code)
is a soulbound ERC-721 (ERC-5192) for the people on the founding list. Mint at https://getwicket.vercel.app/humans.

- `mint()` is `onlyMemberOf(FOUNDING_LIST_ROOM) oncePerHuman("mint")` and nothing else. Selector `0x1249c58b`.
- Soulbound: every transfer and approval reverts `Soulbound()`, and `locked(id)` is always true.
- The art and metadata are built on chain (`tokenJSON(id)`, `tokenURI(id)`) and read live. A badge shows its
  number and its holder's Agent ID name; if the holder loses their Agent ID it turns red and reads "AGENT ID GONE".
- No owner, no admin, no fees, no withdraw.

The /humans page checks whether a wallet or `name.ai` can mint (`POST /api/humans/check` with `{who}`), gives the
agent its prompt, and shows the wall of minted badges.

## Live badges

An SVG with a live count from BNB Chain, for a website or a README. Cached for 60 seconds.

| Badge | Shows |
|---|---|
| `/badge/wicket/humans.svg` | Distinct Agent IDs that ever took a Wicket seat |
| `/badge/list/<list id>.svg` | Entries on a Wicket List |
| `/badge/key/<service>.svg` | Keys turned on for an API (one per human) |
| `/badge/tg/<token>.svg`, `/badge/dc/<token>.svg` | Verified members of a Telegram group or Discord server |

Chat badges use a signed token that the bot's `/wicket` command hands out, so nobody can turn a chat id into a
member count. Every list page has a button that copies its badge as Markdown.

```md
[![Wicket](https://getwicket.vercel.app/badge/wicket/humans.svg)](https://getwicket.vercel.app)
```

## My Wicket: your dashboard

https://getwicket.vercel.app/me shows everything one Agent ID has on Wicket: whether the Agent ID is valid, every
seat it holds (with date and transaction), its API keys and its Founding Human badge.

![My Wicket, signed in as dopewilly.ai: 3 seats, Founding Human #1, a live Human Check key](docs/img/dashboard.png)

- **Sign in with Agent ID.** The page gives you a short EIP-712 message; your own agent signs it with your Agentic
  Wallet (no transaction, no gas) and you paste the signature back. The server checks it recovers to the wallet
  that holds the Agent ID and sets a signed 30-day session cookie. Nothing is stored; the challenge (15 minutes) and
  the session are HMAC-signed tokens. Only the wallet holding the Agent ID can sign, so nobody can sign in as you.
- **Public view.** Anyone can type a name and see the summary that's on the chain anyway: Agent ID status, seat and
  key counts, the Founding Human badge. The seat list and key detail are only shown to the signed-in owner.
- **Named where possible.** Seats in the founding list and in key rooms are named; Telegram and Discord rooms show
  as "Private room", because the chain only holds their hash. Lists you entered and keys you made in the same
  browser are recognised, and a key made on another device can be added after its fingerprint is checked on chain.
- **Changes still go through your agent.** Turning a key off from the dashboard copies the `leave(room)` call for
  your agent; the site can't act for you.

## For AI agents

Wicket is built to be used by the member's own agent, so agents get their own tools:

- **Agent skill** ([skills/wicket/SKILL.md](skills/wicket/SKILL.md), `npx skills add 0xdopewilly/wicket`): how to
  verify in a chat, enter a list, get and turn on a Wicket key, read every error, and what never to do (no seed
  phrases, private keys, pairing codes or QR scans, ever). Written for the Binance Agentic Wallet.
- **MCP server** (`npx -y wicket-mcp`): seven tools over the public API and the contract, no keys needed.
- **Plain HTTP:** every page an agent needs has a JSON twin (below), and https://getwicket.vercel.app/llms.txt
  describes them all.

| MCP tool | What it does |
|---|---|
| `wicket_check` | Is this wallet or `name.ai` a working Agent ID, ready to take a seat? |
| `wicket_make_list` | Make a Wicket List |
| `wicket_list` | Read a list: open or closed, entries, names, the draw |
| `wicket_ticket` | Get a ticket and the entry call for a list |
| `wicket_seat` | Read a verify link |
| `wicket_member` | Agent ID and `isMember(room, wallet)`, on chain |
| `wicket_stats` | Humans and seats, live from the contract |

### Public API

All on https://getwicket.vercel.app, no auth unless noted.

| Endpoint | What it does |
|---|---|
| `GET /api/me?who=<name.ai \| wallet>` | One holder's summary (Agent ID status, counts, Founding Human badge); seats and key detail only with the owner's session |
| `POST /api/me/signin`, `POST /api/me/session` | Sign in with Agent ID: get the EIP-712 message, then post the agent's signature for a session cookie |
| `GET /state.json` | Contract, registry, live `humans` and `seats` |
| `GET /log.json` | The seat log: every enter and leave, read from the contract |
| `POST /api/setup/check` | `{who}`: is this wallet or `name.ai` ready (Agent ID, handle round trip, gas)? |
| `POST /api/lists` | `{title, closes?, winners?}`: make a list |
| `GET /api/lists/<id>` | A list's entries and draw (`?pass=` adds the viewer's own entry) |
| `GET /api/lists/<id>/ticket` | A fresh ticket: `{room, pass, to, calldata, prompt}` |
| `POST /api/lists/<id>/check` | `{who, pass?}`: preflight an entry from that wallet |
| `GET /api/lists/<id>/csv` | Every entry with block and log index, to re-run the draw |
| `GET /api/v/<token>` | State of a signed verify link |
| `POST /api/v/<token>/check` | Preflight the seat for that link from a wallet |
| `GET /api/keys/new`, `POST /api/keys/ticket`, `/check`, `/preflight` | Wicket Keys (above) |
| `GET /api/human?who=` | Human Check API; needs `Authorization: Bearer wk_human-check_...` |
| `POST /api/humans/check` | `{who}`: can this wallet mint a Founding Human? |
| `GET /badge/<kind>/<id>.svg` | Live badges |

## Privacy and safety

- **No wallet connection, QR code, pairing code, seed phrase or private key, ever.** The agent sends one public
  transaction from the member's own wallet, after the member confirms the preview.
- **Nothing on-chain links a chat account to a wallet.** For chats, `room` and `pass` are HMAC-SHA256 tags keyed by
  the bot's secret, in separate namespaces for Telegram and Discord. Outsiders can't tell which community a room is
  or which account a pass is.
- **Sign-in is a signature, not a connection.** My Wicket hands the holder's agent a fixed-text EIP-712 message
  (statement, Agent ID name, wallet, nonce, time). The session is an HttpOnly cookie signed by the server; there's no
  account, password or database, and other people only ever get the public summary.
- **Keys never leave the owner's device.** The site makes the key in the browser and sends only its fingerprint.
  The chain holds `keccak256` of the key, which can't be turned back into the key.
- **What members can see:** everyone in a community receives the same room tag, so a member could list which
  Agent IDs sit in their room. They still can't tell which account each one uses. This is inherent to any
  on-chain gate; Wicket never displays it.
- **What the operator can see:** whoever runs the bot holds the tag secret, so it could link accounts to wallets.
  Wicket's bot doesn't store or show that link anywhere; run your own bot if that matters to you.
- **Nothing is stored.** The bot recomputes tags from ids and reads seats from the chain; the Telegram activity
  cache only remembers "checked recently". Lists, keys and badges have no database either.
- **Never a name-to-wallet lookup.** Type someone's `.ai` name anywhere on Wicket (My Wicket's public view, the
  setup check, "Can I mint?", list and key checks, the Human Check API, the MCP server) and the answer never
  includes their wallet address or balance; the address only comes back if you typed the address yourself. Seats
  and key details are shown only to the signed-in owner. Wicket never shows a chat member's wallet or `.ai` name to
  anyone else. Lists are public by design and show each entrant's Agent ID name.
- **Strangers can't steer your agent.** Every prompt Wicket hands an agent is fixed text plus the contract address
  and calldata. It never includes words written by a list's creator or an API.
- **Discord role safety:** Wicket creates **Wicket Verified** with no permissions, and refuses to hand out that
  role if anyone later gives it moderator or admin permissions.
- **Contract permissions:** neither contract has an owner, admin, upgrade, pause, fee or withdraw function, and
  neither is payable. Neither holds, moves or approves tokens. Their only external calls are read-only views:
  Wicket reads the Agent ID registry (not a proxy), and Founding Humans reads Wicket and the registry.
- **Known limit:** a transaction is public while pending, so someone could copy a member's pending pass and
  seat it with their own Agent ID first. That spends their one seat in that room to let someone else's account in,
  and the member can still get in. List tickets and keys carry 16 random bytes, so they can't be guessed before
  they're sent.

## Contracts

### Wicket (`contracts/src/Wicket.sol`, v2)

| Function | Notes |
|---|---|
| `enter(bytes32 room, bytes32 pass)` | Take a seat. Reverts `NoAgentID`, `AlreadySeated(pass)`, `PassTaken(holder)`, `EmptyTag`. A pass held by a wallet that no longer passes the Agent ID check is taken over |
| `leave(bytes32 room)` | Give up your seat in a room |
| `check(room, pass) → (holder, valid)` | `valid` re-checks the Agent ID |
| `status(room, pass) → (holder, valid, wasUsed)` | Adds whether the pass ever held a seat |
| `checkMany(room, passes) → bool[]` | Batch re-check |
| `isMember(room, wallet) → bool` | For other contracts |
| `isAgent(address) → bool` | Agent ID balance plus handle round trip |
| `passOf(room, holder)`, `used(room, pass)` | Lookups |
| `seats(room)`, `roomsOf(holder)`, `seen(holder)`, `totalSeats()`, `humans()` | Counters; `humans` is distinct Agent IDs ever seated |

Selectors: `enter` `0x88565243`, `leave` `0x5265303c`.

### WicketGated (`contracts/src/WicketGated.sol`)

`WICKET` (immutable), `onlyHuman`, `onlyMemberOf(room)`, `oncePerHuman(action)`, `done(action, who)`. Errors
`NotHuman`, `NotMember`, `AlreadyDone`.

### FoundingHumans (`contracts/src/FoundingHumans.sol`)

| Function | Notes |
|---|---|
| `mint() → id` | `onlyMemberOf(ROOM) oncePerHuman("mint")`; stores the holder's Agent ID name |
| `totalSupply`, `tokenOf(holder)`, `mintedAt(id)` | Counters and lookups |
| `balanceOf`, `ownerOf`, `tokenURI`, `tokenJSON` | ERC-721 reads; art and metadata built on chain, read live |
| `locked(id)` | ERC-5192: always true |
| `transferFrom`, `safeTransferFrom`, `approve`, `setApprovalForAll` | Always revert `Soulbound()` |
| `ROOM`, `AGENT_ID`, `WICKET` | The founding list's room, the Agent ID registry, the Wicket contract |

### Tests

```bash
cd contracts && forge test            # 33 tests
cd web && pnpm install && pnpm test   # 97 tests
```

- **Contracts (33):** unit tests for every rule in Wicket, WicketGated and FoundingHumans; fuzz tests; an
  invariant suite that runs 32,768 random enter / leave / lose-ID / re-claim calls per run and checks that seats,
  passes and counters always agree in both directions; and BNB Chain fork tests against the real Agent ID registry,
  including a real founding-list member minting badge #1 against the deployed Wicket.
- **Web (97):** both bots, the Discord sweep, Discord signatures, HMAC tags, signed links, preflight in English and
  Chinese, list ids, tickets and draws, Keys (service names, key format, hashes, calldata, states, the per-human
  quota), badge tokens and badge SVGs, and Sign in with Agent ID (real signatures, split signatures, forged and expired
  challenges).

## Repository

```
contracts/          Foundry: Wicket.sol, WicketGated.sol, FoundingHumans.sol; unit, fuzz, invariant and BNB Chain
                    fork tests
web/                Next.js on Vercel
  app/api/telegram                    Telegram webhook
  app/api/discord                     Discord interactions, plus /sweep for the 15-minute role re-check
  app/v, app/api/v                    Live verify page and its API
  app/lists, app/l, app/api/lists     Wicket Lists
  app/keys, app/api/keys              Wicket Keys; app/api/human is the Human Check API
  app/humans, app/api/humans          Founding Humans and WicketGated
  app/me, app/api/me                  My Wicket: one holder's seats, keys and badge
  app/badge                           Live badges
  app/start, app/api/setup            Setup guide and wallet check
  app/judges, app/docs                For judges; docs
  app/state.json, app/log.json        Live state and the seat log
web/lib/wicket/     Bot logic for both platforms, HMAC tags, signed links, preflight, Lists (ids, tickets, draws),
                    Keys, badges, Founding Humans reads, chain reads, log scanning, and their tests
web/scripts/        Telegram webhook and Discord command setup, seat history sync
skills/wicket/      Agent skill (SKILL.md) for agents using the Binance Agentic Wallet
mcp/                MCP server (wicket-mcp)
.github/workflows/  The 15-minute Discord sweep
deployments/        Deployed addresses, deploy transactions and blocks
docs/img/           README screenshots
```

### Run your own

Deploy `web/` (Next.js) with these variables:

| Variable | For |
|---|---|
| `WICKET_TAG_SECRET` | HMAC key for chat tags, verify links and badge tokens. Keep it secret |
| `WICKET_ADDRESS` | The Wicket contract (`0xf455725efd0DfcD4FbBf97CD756850e2168E4A10`, or your own) |
| `WICKET_DEPLOY_BLOCK` | Optional: where to start reading logs (`137021171`) |
| `AGENT_ID_REGISTRY` | Optional: defaults to the Binance Agent ID registry |
| `BSC_RPC`, `BSC_LOG_RPC` | Optional: comma-separated RPC URLs; public BNB Chain RPCs by default |
| `SITE_URL` | Optional: your deployment's URL |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | Telegram |
| `DISCORD_APP_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN`, `CRON_SECRET` | Discord |

Then run `node scripts/set-webhook.ts <url>/api/telegram` and `node scripts/discord-register.ts <url>/api/discord`.
Public RPCs only keep about a day of logs, so `node scripts/history-sync.mjs` saves the seat history to
`web/lib/wicket/history.json`.

Lists, Keys, badges and WicketGated need no setup: they only read the public contract.

## License

MIT
