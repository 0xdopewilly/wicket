import { isAddress } from "viem";

// Wicket must never turn an Agent ID name into somebody's wallet (a hackathon red line, and the right
// thing to do). When the caller typed a name, public answers leave the wallet out; a caller who typed
// the address already has it. Its balance stays out too.

export function typedName(who: string): boolean {
  return !isAddress(who.trim());
}

export function withoutWallet<T extends object>(who: string, out: T): T {
  if (!typedName(who)) return out;
  const { wallet: _w, balanceBnb: _b, ...rest } = out as T & { wallet?: unknown; balanceBnb?: unknown };
  return rest as T;
}
