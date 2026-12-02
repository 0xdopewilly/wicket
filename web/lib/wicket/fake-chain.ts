import type { Chain } from "./chain.ts";

// Test helper: the Chain members the bots don't use, with neutral answers. Spread it into a fake
// and override what a test needs.
export function chainExtras(): Omit<Chain, "check" | "status" | "checkMany" | "seats" | "stats"> {
  return {
    handleOf: async () => "",
    ownerOfHandle: async () => "0x0000000000000000000000000000000000000000",
    isAgent: async () => false,
    isMember: async () => false,
    balance: async () => 0n,
    gasPrice: async () => 50_000_000n,
    head: async () => 137_000_000,
    simulateEnter: async () => ({ ok: false, error: "NoAgentID" }),
    findEntered: async () => null,
  };
}
