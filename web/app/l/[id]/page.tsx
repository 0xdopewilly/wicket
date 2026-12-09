import type { Metadata } from "next";
import { ListPage } from "@/components/lists/ListPage.tsx";
import { readList } from "@/lib/wicket/lists.ts";
import { SITE, OG_IMAGE } from "@/lib/site.ts";

// A Wicket List. Everything about the list is in its id; entries come from BNB Chain. Lists are
// made by anyone, so they stay out of search engines.

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const meta = readList(id);
  const title = meta ? `${meta.title} · Wicket List` : "Wicket List";
  const description = meta
    ? `One entry per human, verified with Binance Agent ID on BNB Chain.${meta.winners ? ` ${meta.winners} winner${meta.winners === 1 ? "" : "s"} drawn at close from a block hash.` : ""} Enter with your agent.`
    : "This list link isn't valid.";
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
    images: [OG_IMAGE], title, description, url: `${SITE.url}/l/${id}`, siteName: "Wicket", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <ListPage id={id} url={`${SITE.url}/l/${id}`} />;
}
