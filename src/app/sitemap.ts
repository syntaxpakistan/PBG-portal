import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { PANELS } from "./services/data";

const BASE = "https://biotechnologygateway.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [providers, suppliers] = await Promise.all([
    prisma.providerProfile.findMany({ where: { status: "APPROVED" }, select: { id: true, slug: true, verifiedAt: true } }),
    prisma.supplierProfile.findMany({ where: { status: "APPROVED" }, select: { id: true, slug: true, verifiedAt: true } }),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/services`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE}/marketplace`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/partners`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/biogateway`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/legal`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/legal/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/legal/data`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/legal/compliance`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const serviceRoutes: MetadataRoute.Sitemap = PANELS.map((p) => ({
    url: `${BASE}/services/${p.slug}`,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const partnerRoutes: MetadataRoute.Sitemap = providers.map((p) => ({
    url: `${BASE}/partners/${p.slug ?? p.id}`,
    lastModified: p.verifiedAt ?? undefined,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const supplierRoutes: MetadataRoute.Sitemap = suppliers.map((s) => ({
    url: `${BASE}/suppliers/${s.slug ?? s.id}`,
    lastModified: s.verifiedAt ?? undefined,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...serviceRoutes, ...partnerRoutes, ...supplierRoutes];
}
