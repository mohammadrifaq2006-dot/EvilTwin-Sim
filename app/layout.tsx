import type { Metadata } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "EvilTwin-Sim — Interactive Wi-Fi Phishing & Packet Visualizer",
  description:
    "Interactive browser-based 802.11 Wireless Attack & Defense Simulator demonstrating Evil Twin APs, Deauth Floods, DNS Spoofing, Captive Portals, and cryptographic countermeasures.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#030709] text-slate-100 font-sans selection:bg-[#00e5ff]/25 selection:text-[#00e5ff]">
        {children}
      </body>
    </html>
  );
}
