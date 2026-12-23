export const instant = false;

import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { getAllPlanPricing, getRegistrationPricing } from "@/lib/settings";

export const metadata: Metadata = {
  description:
    "A federated digital marketplace connecting Pakistan's researchers, universities, hospitals and agriculture sector with verified sequencing laboratories, bioinformatics providers and indigenous biotech suppliers, under one roof.",
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Pakistan Biotechnology Gateway",
      url: "https://biotechnologygateway.com",
      logo: "https://biotechnologygateway.com/brand/pbg-logo.webp",
      description:
        "Pakistan's national marketplace for biotech services — verified sequencing labs, bioinformatics providers and indigenous lab suppliers.",
      sameAs: ["https://www.facebook.com/profile.php?id=61596614817013"],
      contactPoint: {
        "@type": "ContactPoint",
        email: "info@biotechnologygateway.com",
        contactType: "customer support",
        areaServed: "PK",
      },
    },
    {
      "@type": "WebSite",
      name: "Pakistan Biotechnology Gateway",
      url: "https://biotechnologygateway.com",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://biotechnologygateway.com/partners?q={search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Service",
      serviceType: "Biotechnology marketplace",
      provider: { "@type": "Organization", name: "Pakistan Biotechnology Gateway" },
      areaServed: { "@type": "Country", name: "Pakistan" },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Biotech services",
        itemListElement: [
          { "@type": "OfferCatalog", name: "DNA & NGS sequencing" },
          { "@type": "OfferCatalog", name: "Molecular biology services" },
          { "@type": "OfferCatalog", name: "Bioinformatics analysis" },
          { "@type": "OfferCatalog", name: "Lab reagents, kits & supplies" },
        ],
      },
    },
  ],
};

export default async function GatewayLanding() {
  const [pricing, registration] = await Promise.all([getAllPlanPricing(), getRegistrationPricing()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <Landing pricing={pricing} registration={registration} />
    </>
  );
}
