import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Join the Gateway",
  description:
    "Join Pakistan's First Biotechnology Gateway, the verified network for sequencing, bioinformatics and lab supply.",
  alternates: { canonical: "/biogateway" },
};

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return children;
}
