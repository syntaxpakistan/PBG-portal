export const instant = false

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHead } from "@/components/portal/ui";
import { setPartnerStatus } from "@/lib/actions/admin";
import { Handshake, FlaskConical, MapPin, Star } from "lucide-react";

export default async function AdminPartnersPage() {
  const providers = await prisma.providerProfile.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ isPartner: "desc" }, { verifiedAt: "desc" }],
    include: { _count: { select: { posts: true, services: true, projects: true } } },
  });
  const partners = providers.filter((p) => p.isPartner);
  const labs = providers.filter((p) => !p.isPartner);

  const row = (p: (typeof providers)[number]) => (
    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-yellow">
          <FlaskConical className="size-4.5" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Link href={`/partners/${p.slug ?? p.id}`} className="text-[14px] font-semibold text-ink hover:underline">{p.orgName}</Link>
            {p.isPartner && (
              <span className="rounded-full bg-yellow/15 px-2 py-0.5 text-[10.5px] font-semibold text-(--st-gold)">Partner</span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-muted">
            <span className="font-mono">{p.orgNo}</span>
            <span className="flex items-center gap-1"><MapPin className="size-3" />{p.city}</span>
            <span>· {p._count.posts} posts · {p._count.services} services · {p._count.projects} projects</span>
            {p.slug && (
              <a href={`https://${p.slug}.biotechnologygateway.com`} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-navy-3 hover:underline">
                {p.slug}.biotechnologygateway.com ↗
              </a>
            )}
          </div>
        </div>
      </div>
      <form action={setPartnerStatus.bind(null, p.id, !p.isPartner)}>
        <button type="submit" className={p.isPartner ? "btn-outline !py-2 text-[12.5px]" : "btn-secondary !py-2 text-[12.5px]"}>
          {p.isPartner ? "Demote to lab" : "Promote to partner"}
        </button>
      </form>
    </div>
  );

  return (
    <div className="max-w-3xl">
      <PageHead
        title="Partners"
        sub="Promoted labs get the full showcase — posts, events, workshops, research tabs and the Partners section of the directory."
      />

      <h2 className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-ink">
        <Handshake className="size-4 text-navy" /> Partners ({partners.length})
      </h2>
      <div className="card divide-y divide-line overflow-hidden">
        {partners.length === 0 && <p className="px-6 py-8 text-center text-[13px] text-muted">No partners yet — promote a lab below.</p>}
        {partners.map(row)}
      </div>

      <h2 className="mb-2 mt-8 flex items-center gap-2 text-[14px] font-semibold text-ink">
        <Star className="size-4 text-muted" /> Verified labs ({labs.length})
      </h2>
      <div className="card divide-y divide-line overflow-hidden">
        {labs.length === 0 && <p className="px-6 py-8 text-center text-[13px] text-muted">No verified labs.</p>}
        {labs.map(row)}
      </div>
    </div>
  );
}
