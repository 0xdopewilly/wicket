// Public links and facts the site shows. Everything here is real and checkable.

export const SITE = {
  url: "https://getwicket.vercel.app",
  contract: "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10",
  registry: "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F",
  deployBlock: 137021171,
  telegram: "https://t.me/wicketid_bot",
  telegramAdd: "https://t.me/wicketid_bot?startgroup=wicket&admin=restrict_members+delete_messages+invite_users",
  discordAdd:
    "https://discord.com/oauth2/authorize?client_id=1577701457312878722&scope=bot+applications.commands&permissions=268454912",
  github: "https://github.com/0xdopewilly/wicket",
  bscscan: "https://bscscan.com/address/0xf455725efd0DfcD4FbBf97CD756850e2168E4A10#code",
  sourcify: "https://repo.sourcify.dev/56/0xf455725efd0DfcD4FbBf97CD756850e2168E4A10",
  humans: "0x49E44797e98433632f823ADA6C5d0b2805F99Ece",
  humansScan: "https://bscscan.com/address/0x49E44797e98433632f823ADA6C5d0b2805F99Ece#code",
  skill: "npx skills add 0xdopewilly/wicket",
  /** The 1:51 demo film. */
  video: "https://youtu.be/gPr0UrvCyMc",
  /** The public "Wicket founding humans" list shown live on the home page. */
  foundingList: "MXwyOWw2Y298MHwwfGpybmZjd3UzfFdpY2tldCBmb3VuZGluZyBodW1hbnM" as string,
} as const;

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** The link-preview card (app/opengraph-image.png), for pages that set their own openGraph block. */
export const OG_IMAGE = { url: "/opengraph-image.png", width: 1200, height: 630, alt: "Wicket: one per human, proven by Binance Agent ID." };
