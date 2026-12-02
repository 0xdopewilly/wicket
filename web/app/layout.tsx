import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Nav } from "@/components/Nav.tsx";
import { Motion } from "@/components/Motion.tsx";
import "./globals.css";

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://getwicket.vercel.app"),
  title: "Wicket · One account per human",
  description:
    "Wicket lets Telegram groups and Discord servers admit each person once, proven by their Binance Agent ID. Their own agent takes a seat on BNB Chain in one transaction.",
  openGraph: {
    title: "Wicket · One account per human",
    description: "Telegram and Discord gates backed by Binance Agent ID on BNB Chain. No wallet connection, no QR codes.",
    url: "https://getwicket.vercel.app",
    siteName: "Wicket",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Wicket · One account per human" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

// Applied before paint so the saved theme never flashes.
const themeInit = `try{var t=localStorage.getItem("wicket-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plex.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <Nav />
        {children}
        <Motion />
      </body>
    </html>
  );
}
