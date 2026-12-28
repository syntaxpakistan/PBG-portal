export const instant = false

import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { FlaskConical, MapPin, Cpu, TestTubes, BadgeCheck, Star, Sparkles, Boxes, Handshake } from "lucide-react";

export const metadata = {
  title: "Verified Lab & Supplier Partners",
  description:
    "Browse Pakistan Biotechnology Gateway's verified partner network — reviewed sequencing laboratories, bioinformatics providers and biotech suppliers searchable by capability, city and category.",
  alternates: { canonical: "/partners" },
};

const isFeatured = (sub: { plan: string; status: string; expiresAt: Date | null } | null | undefined) =>
  !!sub && sub.status === "ACTIVE" && sub.plan === "BASIC";

export default async function PartnersPage({ searchParams }: { searchParams: Promise<{ q?: string; city?: string; cat?: string; tab?: string }> }) {
  const { q, city, cat, tab } = await searchParams;
  const view = tab === "suppliers" ? "suppliers" : "labs";
  const providers = await prisma.providerProfile.findMany({
    where: { status: "APPROVED" },
    include: {
      user: { select: { name: true, subscription: { select: { plan: true, status: true, expiresAt: true } } } },
      _count: { select: { projects: true, quotes: true, services: { where: { active: true, moderation: "APPROVED" } } } },
      reviews: { select: { rating: true } },
    },
    orderBy: { verifiedAt: "desc" },
  });
  const filtered = providers.filter((p) => {
    const text = `${p.orgName} ${p.city} ${p.platforms} ${p.sampleTypes} ${p.serviceCategories}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (city && !p.city.toLowerCase().includes(city.toLowerCase())) return false;
    if (cat && !p.serviceCategories.toLowerCase().includes(cat.toLowerCase())) return false;
    return true;
  });
  // featured (Partner-plan subscribers) rank first
  filtered.sort((a, b) => Number(isFeatured(b.user.subscription)) - Number(isFeatured(a.user.subscription)));

  const suppliers = await prisma.supplierProfile.findMany({
    where: { status: "APPROVED" },
    include: {
      user: { select: { subscription: { select: { plan: true, status: true, expiresAt: true } } } },
      _count: { select: { products: { where: { active: true, moderation: "APPROVED" } }, enquiries: true } },
    },
    orderBy: { verifiedAt: "desc" },
  });
  const filteredSuppliers = suppliers.filter((s) => {
    const text = `${s.orgName} ${s.city} ${s.categories}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (city && !s.city.toLowerCase().includes(city.toLowerCase())) return false;
    if (cat && !s.categories.toLowerCase().includes(cat.toLowerCase())) return false;
    return true;
  });
  filteredSuppliers.sort((a, b) => Number(isFeatured(b.user.subscription)) - Number(isFeatured(a.user.subscription)));

  const cities = [...new Set(view === "labs" ? providers.map((p) => p.city) : suppliers.map((s) => s.city))];
  const cats = [...new Set(view === "labs"
    ? providers.flatMap((p) => p.serviceCategories.split(",").map((c) => c.trim())).filter(Boolean)
    : suppliers.flatMap((s) => s.categories.split(",").map((c) => c.trim())).filter(Boolean))];

  return (
    <main className="min-h-screen bg-paper">
      <Navbar />
      {/* header */}
      <section className="relative overflow-hidden bg-navy pb-14 pt-32">
        <Image
          src="/media/registry-hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="pointer-events-none absolute inset-0 object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/70 via-navy/40 to-navy/85" />
        <div className="relative mx-auto max-w-6xl px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-yellow">Verified partner network</p>
          <h1 className="h-display on-dark mt-3 max-w-2xl !text-[2.6rem]">
            Pakistan&apos;s <em className="grad-text">verified labs &amp; suppliers</em>
          </h1>
          <p className="mt-4 max-w-xl text-[14.5px] text-[#c5d2e1]">
            Every partner is reviewed by the Gateway team before listing. Badges are platform-level
            verification, explicitly non-governmental.
          </p>
          {/* tab switch */}
          <div className="mt-7 inline-flex rounded-full border border-white/15 bg-white/5 p-1">
            <Link href="/partners?tab=labs" className={`flex items-center gap-2 rounded-full px-5 py-2 text-[13px] font-medium transition-colors ${view === "labs" ? "bg-white text-navy" : "text-white/70 hover:text-white"}`}>
              <FlaskConical className="size-4" /> Laboratories
            </Link>
            <Link href="/partners?tab=suppliers" className={`flex items-center gap-2 rounded-full px-5 py-2 text-[13px] font-medium transition-colors ${view === "suppliers" ? "bg-white text-navy" : "text-white/70 hover:text-white"}`}>
              <Boxes className="size-4" /> Suppliers
            </Link>
          </div>
          {/* search */}
          <form className="mt-8 flex flex-wrap gap-3">
            <input type="hidden" name="tab" value={view} />
            <input name="q" defaultValue={q ?? ""} placeholder={view === "labs" ? "Search platforms, sample types, services…" : "Search suppliers, categories…"}
              className="w-full max-w-sm rounded-full border border-white/20 bg-white/10 px-5 py-3 text-[14px] text-white placeholder-white/50 outline-none focus:border-yellow" />
            <select name="city" defaultValue={city ?? ""} className="rounded-full border border-white/20 bg-white/10 px-4 py-3 text-[14px] text-white outline-none [&>option]:text-navy">
              <option value="">All cities</option>
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select name="cat" defaultValue={cat ?? ""} className="rounded-full border border-white/20 bg-white/10 px-4 py-3 text-[14px] text-white outline-none [&>option]:text-navy">
              <option value="">All categories</option>
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button type="submit" className="btn-white !py-3">Search</button>
          </form>
        </div>
      </section>

      {/* listing */}
      <section className="mx-auto max-w-6xl px-6 py-14">
        {view === "suppliers" ? (
          <>
            <p className="mb-5 text-[13px] text-muted">{filteredSuppliers.length} verified supplier{filteredSuppliers.length === 1 ? "" : "s"}</p>
            <div className="grid gap-5 md:grid-cols-2">
              {filteredSuppliers.map((s) => {
                const featured = isFeatured(s.user.subscription);
                return (
                  <Link key={s.id} href={`/suppliers/${s.slug ?? s.id}`} className="card card-hover block p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <span className="grid size-11 place-items-center rounded-xl bg-navy text-yellow">
                          <Boxes className="size-5" strokeWidth={1.8} />
                        </span>
                        <div>
                          <h2 className="text-[16px] font-semibold text-ink">{s.orgName}</h2>
                          <p className="flex items-center gap-2 text-[12px] text-muted">
                            <span className="font-mono font-semibold">{s.orgNo}</span>
                            <span className="flex items-center gap-1"><MapPin className="size-3" /> {s.city}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        {featured && (
                          <span className="flex items-center gap-1 rounded-full bg-(--st-amber-bg) px-2.5 py-1 text-[10.5px] font-semibold text-(--st-amber-fg)">
                            <Sparkles className="size-3" /> Featured partner
                          </span>
                        )}
                        <span className="flex items-center gap-1 rounded-full border border-(--st-green-bd) bg-(--st-green-bg) px-2.5 py-1 text-[10.5px] font-semibold text-(--st-green-fg)">
                          <BadgeCheck className="size-3.5" /> Gateway-verified*
                        </span>
                      </div>
                    </div>
                    {s.bio && <p className="mt-4 text-[13px] leading-relaxed text-body">{s.bio}</p>}
                    <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[12.5px]">
                      <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-muted">Catalogue</dt><dd className="text-ink">{s._count.products} products · {s._count.enquiries} enquiries served</dd></div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {s.categories.split(",").map((c) => (
                        <span key={c} className="rounded-full bg-(--st-blue-bg) px-2.5 py-1 text-[11px] font-medium text-(--st-blue-fg)">{c.trim()}</span>
                      ))}
                    </div>
                  </Link>
                );
              })}
              {filteredSuppliers.length === 0 && (
                <div className="card col-span-full p-14 text-center text-[14px] text-muted">No suppliers match, widen your filters.</div>
              )}
            </div>
          </>
        ) : (
          <>
        {(() => {
          const promoted = filtered.filter((p) => p.isPartner);
          const network = filtered.filter((p) => !p.isPartner);
          const card = (p: (typeof filtered)[number]) => {
            const avg = p.reviews.length ? p.reviews.reduce((n, r) => n + r.rating, 0) / p.reviews.length : null;
            const featured = isFeatured(p.user.subscription);
            return (
            <Link key={p.id} href={`/partners/${p.slug ?? p.id}`} className="card card-hover block p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-navy text-yellow">
                    <FlaskConical className="size-5" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h2 className="text-[16px] font-semibold text-ink">{p.orgName}</h2>
                    <p className="flex items-center gap-2 text-[12px] text-muted">
                      <span className="font-mono font-semibold">{p.orgNo}</span>
                      <span className="flex items-center gap-1"><MapPin className="size-3" /> {p.city}</span>
                      {avg && <span className="flex items-center gap-0.5 text-(--st-gold)"><Star className="size-3 fill-(--st-gold)" />{avg.toFixed(1)}</span>}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  {p.isPartner && (
                    <span className="flex items-center gap-1 rounded-full bg-yellow/15 px-2.5 py-1 text-[10.5px] font-semibold text-(--st-gold)">
                      <Handshake className="size-3" /> Partner
                    </span>
                  )}
                  {featured && (
                    <span className="flex items-center gap-1 rounded-full bg-(--st-amber-bg) px-2.5 py-1 text-[10.5px] font-semibold text-(--st-amber-fg)">
                      <Sparkles className="size-3" /> Featured
                    </span>
                  )}
                  <span className="flex items-center gap-1 rounded-full border border-(--st-green-bd) bg-(--st-green-bg) px-2.5 py-1 text-[10.5px] font-semibold text-(--st-green-fg)">
                    <BadgeCheck className="size-3.5" /> Gateway-verified*
                  </span>
                </div>
              </div>
              {p.bio && <p className="mt-4 text-[13px] leading-relaxed text-body">{p.bio}</p>}
              <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[12.5px]">
                <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-muted">Platforms</dt><dd className="text-ink">{p.platforms}</dd></div>
                <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-muted">Sample types</dt><dd className="text-ink">{p.sampleTypes}</dd></div>
                {p.hpcCapacity && <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-muted">HPC</dt><dd className="flex items-center gap-1 text-ink"><Cpu className="size-3.5 text-muted" /> {p.hpcCapacity}</dd></div>}
                <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-muted">Track record</dt><dd className="text-ink">{p._count.projects} projects · {p._count.quotes} quotes{p._count.services > 0 ? ` · ${p._count.services} listed services` : ""}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {p.serviceCategories.split(",").map((c) => (
                  <span key={c} className="rounded-full bg-(--st-blue-bg) px-2.5 py-1 text-[11px] font-medium text-(--st-blue-fg)"><TestTubes className="mr-1 inline size-3" />{c.trim()}</span>
                ))}
              </div>
            </Link>
            );
          };

          return (
            <>
              {promoted.length > 0 && (
                <>
                  <h2 className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-ink">
                    <Handshake className="size-4 text-navy" /> Partners
                    <span className="text-[12px] font-normal text-muted">{promoted.length} — the Gateway&apos;s own featured labs</span>
                  </h2>
                  <div className="mb-10 grid gap-5 md:grid-cols-2">{promoted.map(card)}</div>
                </>
              )}
              <h2 className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-ink">
                <FlaskConical className="size-4 text-navy" /> Labs network
                <span className="text-[12px] font-normal text-muted">{network.length} verified facilit{network.length === 1 ? "y" : "ies"}</span>
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                {network.map(card)}
                {filtered.length === 0 && (
                  <div className="card col-span-full p-14 text-center text-[14px] text-muted">No facilities match, widen your filters.</div>
                )}
              </div>
            </>
          );
        })()}
          </>
        )}
        <p className="mt-8 text-[11.5px] text-muted">
          *Verification is a platform-level review by the Gateway team, not a government accreditation or license.
        </p>
      </section>
      <Footer />
    </main>
  );
}
