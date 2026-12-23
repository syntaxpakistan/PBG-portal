import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api",
        "/dashboard",
        "/lab",
        "/supplier",
        "/invoices",
        "/notifications",
        "/login",
        "/forgot-password",
        "/reset-password",
        "/verify-2fa",
      ],
    },
    sitemap: "https://biotechnologygateway.com/sitemap.xml",
  };
}
