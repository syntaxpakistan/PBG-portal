import { prisma } from "@/lib/prisma";

/** "CAS-NGS, Center for X" -> "cas-ngs-center-for-x" */
export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/g, "") || "org"
  );
}

/** first free slug for an org name, appends -2, -3… on collision */
export async function uniqueOrgSlug(name: string, kind: "provider" | "supplier"): Promise<string> {
  const base = slugify(name);
  const taken = (slug: string) =>
    kind === "provider"
      ? prisma.providerProfile.findUnique({ where: { slug }, select: { id: true } })
      : prisma.supplierProfile.findUnique({ where: { slug }, select: { id: true } });
  let slug = base;
  for (let i = 2; await taken(slug); i++) slug = `${base}-${i}`;
  return slug;
}
