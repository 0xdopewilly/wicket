import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { createPublicClient, http } from "viem";
import { bsc } from "viem/chains";
import { WICKET_ABI } from "@/lib/wicket/abi.ts";
import { readList } from "@/lib/wicket/lists.ts";
import { SITE } from "@/lib/site.ts";

// The card X, WhatsApp and Telegram show when a list link is shared: the title, the live count,
// and the brand's yellow I on true black.

export const alt = "A Wicket List: one entry per human";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const YELLOW = "#FCD535";

async function seats(room: `0x${string}`): Promise<number | null> {
  try {
    const c = createPublicClient({ chain: bsc, transport: http(process.env.BSC_LOG_RPC ?? "https://bsc-rpc.publicnode.com", { timeout: 4000 }) });
    const wicket = (process.env.WICKET_ADDRESS ?? SITE.contract) as `0x${string}`;
    return Number(await c.readContract({ address: wicket, abi: WICKET_ABI, functionName: "seats", args: [room] }));
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = readList(id);
  const [bold, medium, mono, count] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/IBMPlexSans-Bold.ttf")),
    readFile(join(process.cwd(), "assets/fonts/IBMPlexSans-Medium.ttf")),
    readFile(join(process.cwd(), "assets/fonts/IBMPlexMono-Medium.ttf")),
    meta ? seats(meta.room) : Promise.resolve(null),
  ]);
  const title = meta?.title ?? "Wicket List";
  const now = Math.floor(Date.now() / 1000);
  const status = !meta
    ? ""
    : meta.closes === 0
      ? "Open"
      : meta.closes <= now
        ? "Closed"
        : `Closes ${new Date(meta.closes * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  const draw = meta && meta.winners > 0 ? ` · ${meta.winners} winner${meta.winners === 1 ? "" : "s"} drawn from a block hash` : "";
  const size2 = title.length > 40 ? 64 : title.length > 22 ? 78 : 96;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#000",
          color: "#f7f7f2",
          fontFamily: "Plex",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 110,
            width: 92,
            height: 330,
            borderRadius: 14,
            background: "linear-gradient(160deg, #ffe066 0%, #f7b602 55%, #c98a00 100%)",
            transform: "rotate(-11deg)",
            boxShadow: "0 0 90px 10px rgba(252,213,53,0.55), 0 0 260px 90px rgba(252,213,53,0.16)",
          }}
        />

        <div style={{ display: "flex", flexDirection: "column", padding: "64px 72px 0", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Mono", fontSize: 24, letterSpacing: 3, color: "#8f8f89" }}>
            <div style={{ width: 12, height: 30, borderRadius: 2, background: YELLOW }} />
            <span style={{ color: "#f7f7f2" }}>WICKET LIST</span>
            {status && <span>· {status.toUpperCase()}</span>}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 40,
              maxWidth: 840,
              fontSize: size2,
              lineHeight: 1.0,
              letterSpacing: -3,
              fontWeight: 700,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 22, marginTop: "auto", marginBottom: 40 }}>
            {count !== null && (
              <span style={{ fontSize: 132, lineHeight: 0.8, fontWeight: 700, color: YELLOW, letterSpacing: -6 }}>{count}</span>
            )}
            <span style={{ display: "flex", flexDirection: "column", fontFamily: "PlexMedium", fontSize: 28, color: "#c9c9c4", paddingBottom: 4 }}>
              <span>{count === 1 ? "human" : "humans"} on the list</span>
              <span style={{ fontSize: 22, color: "#8f8f89" }}>one entry per Binance Agent ID{draw}</span>
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: 74,
            background: YELLOW,
            color: "#000",
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: 1,
            paddingLeft: 40,
            gap: 26,
            whiteSpace: "nowrap",
          }}
        >
          {["ONE ENTRY PER HUMAN", "BINANCE AGENT ID", "BNB CHAIN", "ENTER WITH YOUR AGENT"].map((t) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 26 }}>
              <span>{t}</span>
              <div style={{ width: 8, height: 26, background: "#000", borderRadius: 1 }} />
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Plex", data: bold, weight: 700, style: "normal" },
        { name: "PlexMedium", data: medium, weight: 500, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
    },
  );
}
