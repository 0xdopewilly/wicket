import { createPublicClient, encodeFunctionData, fallback, http, parseAbi } from "viem";
import { bsc } from "viem/chains";
import { SITE } from "../site.ts";
import { listRoom } from "./lists.ts";
import { agentPrompt } from "./tags.ts";

// Wicket Founding Humans: a soulbound badge for the founding list, minted by the holder, gated on
// chain by WicketGated (onlyMemberOf(founding list room) + oncePerHuman("mint")). Everything here
// reads BNB Chain; nothing is stored.

export const FOUNDING_HUMANS = SITE.humans as `0x${string}`;
export const FOUNDING_ROOM = listRoom(SITE.foundingList);

const ABI = parseAbi([
  "function totalSupply() view returns (uint256)",
  "function ownerOf(uint256) view returns (address)",
  "function tokenOf(address) view returns (uint256)",
  "function tokenJSON(uint256) view returns (string)",
  "function mint() returns (uint256)",
]);
const WICKET_ABI = parseAbi(["function isMember(bytes32 room, address who) view returns (bool)"]);
const REG_ABI = parseAbi(["function handleOf(address) view returns (string)", "function ownerOfHandle(string) view returns (address)"]);
const REGISTRY = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F" as const;

export type Human = { id: number; owner: `0x${string}`; name: string; live: boolean; image: string; block: number };

let client: ReturnType<typeof createPublicClient> | null = null;
function bnb() {
  if (!client) {
    const rpcs = (process.env.BSC_RPC ? process.env.BSC_RPC.split(",") : ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org"]).map((s) => s.trim()).filter(Boolean);
    client = createPublicClient({ chain: bsc, transport: fallback(rpcs.map((u) => http(u, { timeout: 10_000, retryCount: 1 }))) });
  }
  return client;
}

/** Every badge so far (newest first, up to `max`), read from the contract's on-chain metadata. */
export async function readHumans(max = 60): Promise<{ total: number; humans: Human[] }> {
  const c = bnb();
  const total = Number(await c.readContract({ address: FOUNDING_HUMANS, abi: ABI, functionName: "totalSupply" }));
  const ids = Array.from({ length: Math.min(total, max) }, (_, i) => total - i);
  const humans = await Promise.all(
    ids.map(async (id): Promise<Human> => {
      const [owner, raw] = await Promise.all([
        c.readContract({ address: FOUNDING_HUMANS, abi: ABI, functionName: "ownerOf", args: [BigInt(id)] }),
        c.readContract({ address: FOUNDING_HUMANS, abi: ABI, functionName: "tokenJSON", args: [BigInt(id)] }),
      ]);
      const j = JSON.parse(raw) as { image: string; attributes: { trait_type: string; value: string | number }[] };
      const attr = (k: string) => j.attributes.find((a) => a.trait_type === k)?.value;
      return { id, owner, name: String(attr("Agent ID") ?? ""), live: attr("Status") === "Human", image: j.image, block: Number(attr("Minted at block") ?? 0) };
    }),
  );
  return { total, humans };
}

export type Eligibility = { wallet?: `0x${string}`; name?: string; onList: boolean; minted: number; error?: string };

/** Can this wallet (or Agent ID name) mint? On the founding list, and no badge yet. */
export async function eligibility(input: string): Promise<Eligibility> {
  const c = bnb();
  const v = input.trim();
  let wallet: `0x${string}`;
  if (/^0x[0-9a-fA-F]{40}$/.test(v)) wallet = v as `0x${string}`;
  else {
    const name = v.toLowerCase().replace(/\.ai$/, "");
    if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(name)) return { onList: false, minted: 0, error: "Type an Agent ID name like ada.ai, or a wallet address." };
    wallet = await c.readContract({ address: REGISTRY, abi: REG_ABI, functionName: "ownerOfHandle", args: [name] });
    if (/^0x0{40}$/i.test(wallet)) return { onList: false, minted: 0, error: `No Agent ID is called ${name}.ai.` };
  }
  const [onList, minted, name] = await Promise.all([
    c.readContract({ address: SITE.contract as `0x${string}`, abi: WICKET_ABI, functionName: "isMember", args: [FOUNDING_ROOM, wallet] }),
    c.readContract({ address: FOUNDING_HUMANS, abi: ABI, functionName: "tokenOf", args: [wallet] }),
    c.readContract({ address: REGISTRY, abi: REG_ABI, functionName: "handleOf", args: [wallet] }).catch(() => ""),
  ]);
  return { wallet, ...(name ? { name: `${name}.ai` } : {}), onList, minted: Number(minted) };
}

export const MINT_CALLDATA = encodeFunctionData({ abi: ABI, functionName: "mint" });
export const MINT_PROMPT = agentPrompt("human", FOUNDING_HUMANS, MINT_CALLDATA);

export const GATED_SNIPPET = `// copy contracts/src/WicketGated.sol from github.com/0xdopewilly/wicket (MIT)
import {WicketGated, IWicket} from "./WicketGated.sol";

contract Drop is WicketGated {
    // keccak256("wicket:list:v1:" + your Wicket List id), or any room
    bytes32 constant LIST = 0x2e16…6e8e;

    constructor() WicketGated(IWicket(${SITE.contract})) {}

    // only people on the list, once each
    function claim() external onlyMemberOf(LIST) oncePerHuman("claim") {
        // ...
    }

    // any Agent ID holder, checked live
    function vote(uint8 option) external onlyHuman oncePerHuman("vote") {
        // ...
    }
}`;

/** The badge art exactly as FoundingHumans._svg draws it, for the preview before anyone mints. */
export function previewSvg(n: string, who: string, live = true): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#000"/>' +
    '<rect x="0" y="0" width="600" height="10" fill="#fcd535"/>' +
    '<g font-family="Helvetica,Arial,sans-serif" font-weight="700">' +
    '<rect x="52" y="62" width="14" height="52" rx="3" fill="#fcd535"/>' +
    '<text x="80" y="108" font-size="48" fill="#fff" letter-spacing="-1">wicket</text>' +
    '<text x="52" y="250" font-size="26" fill="#8f8f89" letter-spacing="6">FOUNDING HUMAN</text>' +
    `<text x="46" y="400" font-size="150" fill="#fcd535" letter-spacing="-6">#${n}</text>` +
    `<text x="52" y="470" font-size="40" fill="#fff">${who}</text>` +
    (live
      ? '<rect x="52" y="505" width="190" height="44" rx="22" fill="#fcd535"/><text x="147" y="534" font-size="18" fill="#000" text-anchor="middle" letter-spacing="2">STILL HUMAN</text>'
      : '<rect x="52" y="505" width="230" height="44" rx="22" fill="#f6465d"/><text x="167" y="534" font-size="18" fill="#000" text-anchor="middle" letter-spacing="2">AGENT ID GONE</text>') +
    '<text x="548" y="534" font-size="15" fill="#8f8f89" text-anchor="end" letter-spacing="2">ONE PER AGENT ID</text>' +
    "</g></svg>"
  );
}

export const svgDataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
