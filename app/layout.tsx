import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { TickerTape } from "@/components/TickerTape";
import { getQuotes } from "@/lib/providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://blackvant.space"),
  title: {
    default: "BlackVant — AI Market Intelligence for Forex, Crypto & Stocks",
    template: "%s · BlackVant",
  },
  description:
    "BlackVant is an AI fintech platform that analyses forex, crypto and stocks with a transparent signal engine — live-style quotes, technical indicators, risk levels, an AI analyst and a trader community.",
  keywords: [
    "BlackVant",
    "AI trading",
    "fintech",
    "forex analysis",
    "crypto analysis",
    "stock analysis",
    "technical analysis",
    "trading signals",
    "market screener",
  ],
  applicationName: "BlackVant",
  openGraph: {
    type: "website",
    url: "https://blackvant.space",
    siteName: "BlackVant",
    title: "BlackVant — AI Market Intelligence for Forex, Crypto & Stocks",
    description:
      "Explainable AI signals, multi-market coverage, a real-time screener and a community — all in one terminal.",
  },
  twitter: {
    card: "summary_large_image",
    title: "BlackVant — AI Market Intelligence",
    description: "Explainable AI signals for forex, crypto and stocks.",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070a",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const quotes = await getQuotes();
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-ink font-sans text-fg antialiased">
        <Navbar />
        <TickerTape quotes={quotes} />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
