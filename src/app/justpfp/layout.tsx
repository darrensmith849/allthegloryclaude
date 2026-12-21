import type { Metadata } from "next";
import { Cormorant_Garamond, IBM_Plex_Mono, Inter, Rajdhani } from "next/font/google";
import "./jpfpa.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--jpfp-serif",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
  variable: "--jpfp-sans",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--jpfp-mono",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--jpfp-accent",
});

export const metadata: Metadata = {
  title: { absolute: "Just PFP Art — A Premium Art Experience" },
  description:
    "An editorial exploration of Just PFP Art, from the confirmed Originals to an evolving collection of art and identities.",
  robots: { index: false, follow: false },
  icons: {
    icon: "/jpfpa/favicon.png",
    apple: "/jpfpa/favicon.png",
  },
  openGraph: {
    title: "Just PFP Art — A Premium Art Experience",
    description:
      "Discover the Originals, collection chapters and curated exhibitions in the Just PFP Art premium gallery.",
    type: "website",
    images: [
      {
        url: "/jpfpa/hero-1195-static.jpg",
        width: 1008,
        height: 1008,
        alt: "Just PFP Art — Forever Mint No. 1195",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Just PFP Art — A Premium Art Experience",
    description:
      "Discover the Originals, collection chapters and curated exhibitions in the Just PFP Art premium gallery.",
    images: ["/jpfpa/hero-1195-static.jpg"],
  },
};

export default function JustPfpLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`jpfp ${cormorant.variable} ${inter.variable} ${mono.variable} ${rajdhani.variable}`}
    >
      {children}
    </div>
  );
}
