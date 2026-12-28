import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { PromoPopup } from "@/components/promo-popup";
import "./globals.css";

const helixa = Inter({
  variable: "--font-helixa",
  subsets: ["latin"],
});

const luxora = Space_Grotesk({
  variable: "--font-luxora",
  weight: ["300", "400", "500"],
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c1f33",
};

const SITE_URL = "https://biotechnologygateway.com";
const SITE_NAME = "Pakistan Biotechnology Gateway";
const SITE_DESCRIPTION =
  "Pakistan's national marketplace for biotech services — verified DNA sequencing labs, bioinformatics providers and indigenous lab suppliers. Submit an RFQ, compare sealed quotes, and manage projects in one escrow-protected workspace.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Sequencing, Bioinformatics & Biotech Supply Marketplace`,
    template: "%s | Pakistan Biotechnology Gateway",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "DNA sequencing Pakistan",
    "NGS sequencing services Pakistan",
    "Sanger sequencing Pakistan",
    "whole genome sequencing Pakistan",
    "bioinformatics services Pakistan",
    "qPCR services Pakistan",
    "molecular biology services",
    "verified laboratories Pakistan",
    "biotech suppliers Pakistan",
    "lab reagents and kits Pakistan",
    "genomics marketplace",
    "biotechnology gateway",
    "research services marketplace",
    "Punjab sequencing lab",
    "Faisalabad biotechnology",
  ],
  authors: [{ name: "Syntax of Life" }],
  creator: "Syntax of Life",
  publisher: SITE_NAME,
  category: "Biotechnology",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Sequencing, Bioinformatics & Biotech Supply Marketplace`,
    description: SITE_DESCRIPTION,
    images: [{ url: "/media/hero-dna-poster.webp", width: 1200, height: 630, alt: "Pakistan Biotechnology Gateway" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Sequencing, Bioinformatics & Biotech Supply Marketplace`,
    description: SITE_DESCRIPTION,
    images: ["/media/hero-dna-poster.webp"],
  },
  formatDetection: { telephone: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html suppressHydrationWarning
      lang="en"
      className={`${helixa.variable} ${luxora.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-body">
        <Providers>{children}</Providers>
        <PromoPopup />
      </body>
    </html>
  );
}
