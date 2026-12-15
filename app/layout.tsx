import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/layout/Providers";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari", "latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Saarthi — Har Kadam Aapke Saath", template: "%s · Saarthi" },
  description: "Discover welfare schemes you may qualify for, collect documents once, apply and track, with voice help in English, Hindi and Marathi. Independent guidance platform, not a government portal.",
};
export const viewport: Viewport = { themeColor: "#C94A08", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="standard" className={`${inter.variable} ${deva.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased"><Providers>{children}</Providers></body>
    </html>
  );
}
