# Wicket

**One Telegram account per human, proven by a Binance Agent ID on BNB Chain.**

Wicket is a Telegram bot ([@wicketid_bot](https://t.me/wicketid_bot)) and a smart contract on BNB Chain.
A group that adds Wicket mutes new members until they take a seat. A member's own AI agent takes the
seat with one transaction from their Binance Agentic Wallet, and the contract only seats wallets that
hold an Agent ID. Agent IDs are one per person and cannot be transferred, so every seat is a different human.

- Bot: https://t.me/wicketid_bot
- Site: https://getwicket.vercel.app
- Contract: [`0x41500a1d0eE72f7b1BA28f05251b0B39c6F4ED02`](https://bscscan.com/address/0x41500a1d0eE72f7b1BA28f05251b0B39c6F4ED02#code) (BNB Chain, verified on BscScan and Sourcify)
- Agent ID registry: [`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`](https://bscscan.com/address/0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F)
- Agent skill: `npx skills add 0xdopewilly/wicket`

Built for the Binance Wallet × BNB Chain Agent ID Hackathon.

## Why

Crypto Telegram groups are run over by bots, sock puppets and airdrop farms. Captcha bots stop scripts,
not people with fifty accounts. What a group really wants is a cheap proof that each account is a
different person, without collecting anyone's wallet or identity.

A Binance Agent ID is that proof. Each Binance user can claim exactly one, it can't be transferred
or sold, and it lives on BNB Chain where any contract can check it. Wicket turns it into a seat:
one seat per Agent ID per group, and one Agent ID per Telegram account.

## How it works

1. **Join.** Someone joins a group that uses Wicket. The bot mutes them and posts a "Verify with Agent ID" button.
2. **Ticket.** The button opens a DM with an instruction for the member's agent: call `enter(room, pass)` on
   the Wicket contract. `room` and `pass` are HMAC tags the bot derives from the group and the account.
3. **Agent.** The member pastes it to Binance AI Pro or their own agent with the Agentic Wallet skill. The agent
   previews the call, the member confirms, and the Agentic Wallet sends it (Developer Mode on).
4. **Seat.** The contract checks the sender holds an Agent ID and that the `.ai` handle resolves back to it, then
   records the seat. It refuses a second seat for the same Agent ID in that group, and a second Agent ID for the
   same account.
5. **Unmute.** The member taps "Check my seat". The bot reads `check(room, pass)` from BNB Chain and unmutes them.

Returning members with a live seat are never muted again. A member who wants to move their seat to another
Telegram account calls `leave(room)` and verifies the new one.

## How Agent ID is used

| Agent ID property | What Wicket does with it |
|---|---|
| One per person | One seat per Agent ID per group, so one account per human |
| Non-transferable | A verified seat can't be bought, sold or rented |
| On-chain on BNB Chain | The contract checks `balanceOf` and `handleOf` → `ownerOfHandle` round trip on every seat |
| Name of an Agentic Wallet | The member's agent does the verification; nobody connects a wallet to a website |

Every group that adds Wicket gives its members a reason to claim an Agent ID.

## Privacy and safety

- **No wallet connection, QR code, pairing code, seed phrase or key, ever.** The agent sends one public
  transaction from the member's own wallet, after the member confirms the preview.
- **Nothing on-chain links a Telegram account to a wallet.** `room` and `pass` are HMAC-SHA256 tags keyed by
  the bot's secret. The chain shows that some Agent ID took a seat in some room, not which group or account.
- **The bot stores nothing.** It recomputes tags from the chat and user ids and reads the seat from the chain.
- **Not a lookup tool.** Wicket never shows a member's wallet or `.ai` name to anyone else.
- **Contract permissions:** no owner, no admin, no upgrade, no pause, no mint, no fees, no withdraw. Every
  function is non-payable. It never holds, moves or approves tokens. Its only external calls are read-only
  views on the Agent ID registry.

## Contract

`contracts/src/Wicket.sol`

| Function | Notes |
|---|---|
| `enter(bytes32 room, bytes32 pass)` | Take a seat. Reverts `NoAgentID`, `AlreadySeated(pass)`, `PassTaken(holder)`, `EmptyTag` |
| `leave(bytes32 room)` | Give up your seat in a room |
| `check(bytes32 room, bytes32 pass) → (address holder, bool valid)` | What the bot reads; `valid` re-checks the Agent ID |
| `isAgent(address) → bool` | Agent ID balance plus handle round trip |
| `seats(room)`, `roomsOf(holder)`, `totalSeats()`, `humans()` | Counters; `humans` is distinct Agent IDs ever seated |

Selectors: `enter` `0x88565243`, `leave` `0x5265303c`.

## Add Wicket to a group

1. Add [@wicketid_bot](https://t.me/wicketid_bot) to the group.
2. Make it an admin with the **Ban users** permission. It replies "Wicket is on".
3. New members are gated from then on. Existing members can verify with `/verify`. `/wicket` shows the count.

## Repository

```
contracts/        Foundry project: Wicket.sol, tests (unit, fuzz, BNB Chain fork test against the real registry)
web/              Next.js app on Vercel: Telegram webhook (app/api/telegram), live state (app/state.json), site
web/lib/wicket/   Bot logic, HMAC tags, chain reads, Telegram client, and their tests
skills/wicket/    Agent skill (SKILL.md) for agents using the Binance Agentic Wallet
deployments/      Deployed addresses
```

```bash
# contracts
cd contracts && forge test            # 12 tests, including a fork of BNB Chain

# bot
cd web && pnpm install && pnpm test   # 15 tests
```

Running your own bot: set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`,
`WICKET_TAG_SECRET` and `WICKET_ADDRESS`, then deploy `web/` and run `node scripts/set-webhook.ts <url>/api/telegram`,
or run `pnpm bot:poll` locally.

## License

MIT
