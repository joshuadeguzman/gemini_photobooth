import type { Metadata, Viewport } from "next";
import { Fraunces, Pixelify_Sans } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/config/brand";

const pixelify = Pixelify_Sans({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-pixelify" });
/** Serif for the film-card headline (BRAND.filmHeadline). */
const fraunces = Fraunces({ subsets: ["latin"], weight: ["700"], variable: "--font-fraunces" });

export const metadata: Metadata = {
  title: BRAND.name,
  description: "Upload a selfie, pick a place, and Gemini Omni makes you the star of a short film there.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fbf6ec" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${pixelify.variable} ${fraunces.variable}`}>
      <head>
        {/* Body font. Falls back to the system sans if Google Fonts is unreachable. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
