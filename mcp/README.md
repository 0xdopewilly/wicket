# wicket-mcp

MCP tools for AI agents using [Wicket](https://getwicket.vercel.app): one account per human, proven by Binance Agent ID on BNB Chain.

An agent can check whether someone's Agent ID is ready, make and read one-per-human lists (giveaways, allowlists, sign-ups), get the one contract call that puts a member on a list, read a Telegram or Discord verify link, and ask the Wicket contract whether a wallet is a member.

This server **never holds keys and never sends a transaction**. Every entry is sent by the member's own Binance Agentic Wallet, after a preview they confirm.

## Tools

| Tool | What it does |
| --- | --- |
| `wicket_check` | Is this Agent ID (`ada.ai`) or wallet ready? It simulates the real `enter()` call on BNB Chain, for one list or as a general setup check. Answers in English or 简体中文. Sends nothing. |
| `wicket_make_list` | Make a list: a title, an optional closing time and winners. It returns the share link. Winners are drawn from the hash of the first block after closing. |
| `wicket_list` | Read a list: open or closed, the Agent IDs on it, and the draw's seed and winners. |
| `wicket_ticket` | Get a ticket: `to`, `inputData` and value 0 for the member's Agentic Wallet, the `baw contract-call` commands, and a paste-ready prompt. |
| `wicket_seat` | Read a verify link (`/v/<token>`) that the Telegram bot or Discord app sent: the seat's state and the call that takes it. |
| `wicket_member` | On-chain: does a wallet hold a working Agent ID, and is it a member of a room or list? This is `isMember(room, wallet)`, the same call any contract can make. |
| `wicket_stats` | On-chain: the number of Agent ID holders seated, and seats across every room. |

## Use it

From npm:

```json
{
  "mcpServers": {
    "wicket": { "command": "npx", "args": ["-y", "wicket-mcp"] }
  }
}
```

From this repository:

```json
{
  "mcpServers": {
    "wicket": { "command": "node", "args": ["/path/to/wicket/mcp/index.mjs"] }
  }
}
```

Claude Code: `claude mcp add wicket -- npx -y wicket-mcp`

Optional environment:

- `WICKET_SITE`: the Wicket app. Default: `https://getwicket.vercel.app`.
- `WICKET_RPC`: a BNB Chain RPC. Default: `https://bsc-rpc.publicnode.com`.

## Sending an entry

`wicket_ticket` returns the call. The member's agent sends it with the Binance Agentic Wallet. Developer Mode must be on, because an entry is a contract call.

```
baw contract-call preview --binanceChainId 56 --from <their wallet> --to 0xf455725efd0DfcD4FbBf97CD756850e2168E4A10 --value 0 --inputData <inputData>
# show the member the preview; only after they confirm:
baw contract-call execute --requestId <id>
```

One entry per Agent ID per list is enforced by the contract. The contract is [verified on BscScan](https://bscscan.com/address/0xf455725efd0DfcD4FbBf97CD756850e2168E4A10#code).

## Test

`npm test` drives every tool through a real MCP client against the live site and BNB Chain. It is read-only, except that `wicket_make_list` makes a throwaway list, which stores nothing.

MIT
