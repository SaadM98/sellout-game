import type { Metadata, Viewport } from "next";
import { Fredoka, Luckiest_Guy } from "next/font/google";
import "./globals.css";

const body = Fredoka({ subsets: ["latin"], variable: "--font-body" });
const display = Luckiest_Guy({ subsets: ["latin"], weight: "400", variable: "--font-display" });

export const metadata: Metadata = {
  title: "Sellout",
  description: "The party game that puts a price on your friends.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#A8E8FF",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
