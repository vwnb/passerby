import type { Metadata } from "next";
import { Cormorant_Garamond, Geist_Mono } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Passerby — private reachability",
  description: "A private directory for reaching people through legitimate communication relationships.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en" className={`${cormorant.variable} ${geistMono.variable} h-full`}><body className="min-h-full">{children}</body></html>;
}
