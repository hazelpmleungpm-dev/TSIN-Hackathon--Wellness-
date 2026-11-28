import type { Metadata } from "next";
import { Figtree, IBM_Plex_Sans_Thai, IBM_Plex_Sans_Thai_Looped } from "next/font/google";
import "./globals.css";

// Figtree for Latin text; Thai falls back to IBM Plex Sans Thai.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
// Loopless Thai for the caregiver dashboard; looped Thai (easier for older readers) for the parent chat.
const plex = IBM_Plex_Sans_Thai({ variable: "--font-plex", subsets: ["thai", "latin"], weight: ["400", "500", "600", "700"] });
const looped = IBM_Plex_Sans_Thai_Looped({ variable: "--font-looped-src", subsets: ["thai", "latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "ห่วงใย Huang Yai: care from afar",
  description: "Your parents' health, watched over every day, even when you live 500 km away. Hackathon demo with fictional data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${figtree.variable} ${plex.variable} ${looped.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
