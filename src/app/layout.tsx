import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const body = Inter({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const heading = Space_Grotesk({ variable: "--font-heading", subsets: ["latin"], weight: ["500", "600", "700"], display: "swap" });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "500", "600"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "Cutmark — Design it. Proof it. Print it.", template: "%s · Cutmark" },
  description:
    "Web-to-print for labels & stickers, race numbers, MTB boards, stamps, trophies and laser-cut work. Instant prices, in-browser design, versioned proofs.",
};

export const viewport: Viewport = {
  themeColor: "#0E0F12",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${body.variable} ${heading.variable} ${code.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
