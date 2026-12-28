export const instant = false

import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import {
  FlaskConical, MapPin, Cpu, BadgeCheck, Star, Globe, UserRound, Award,
  ArrowLeft, Megaphone, Phone, Mail, Building2, TestTubes, FolderKanban,
  Quote, CalendarDays, GraduationCap, BookOpen, ClipboardList, ExternalLink,
} from "lucide-react";
import { pkr } from "@/lib/constants";
import { getSession } from "@/lib/session";
import { CasNgsCalculator } from "@/components/partners/cas-ngs-calculator";
import { ProfileTabs } from "./profile-tabs";
import type { OrgPost } from "@prisma/client";

const fileUrl = (key: string) => `/api/files/${key}?inline=1`;
const dFmt = { day: "numeric", month: "short", year: "numeric" } as const;

const SOCIAL_ICONS: Record<string, string> = {
  Facebook: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z",
  LinkedIn: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z",
};

const POST_KIND_META: Record<string, { label: string; Icon: typeof Megaphone }> = {
  announcement: { label: "Announcement", Icon: Megaphone },
  event: { label: "Event", Icon: CalendarDays },
  workshop: { label: "Workshop", Icon: GraduationCap },
  research: { label: "Research", Icon: BookOpen },
};

// evaluated once per server start — posts expire on a day-scale horizon
const NOW = new Date();

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.providerProfile.findFirst({ where: { OR: [{ slug: id }, { id }] }, select: { orgName: true, city: true, status: true, serviceCategories: true, platforms: true, slug: true } });
  if (!p || p.status !== "APPROVED") return { title: "Partner" };
  return {
    title: `${p.orgName}, ${p.city}`,
    description: `Gateway-verified laboratory in ${p.city}, Pakistan — ${p.serviceCategories} on ${p.platforms}. View capabilities and listed services on Pakistan Biotechnology Gateway.`,
    alternates: { canonical: `/partners/${p.slug ?? id}` },
  };
}

/** single post card — one shape for feed, events, workshops, research & registration */
function PostCard({ post, orgName }: { post: OrgPost; orgName: string }) {
  const meta = POST_KIND_META[post.kind] ?? POST_KIND_META.announcement;
  const regOpen = post.regUrl && (!post.regDeadline || post.regDeadline > NOW);
  return (
    <div className="card overflow-hidden">
      {post.imageKey && (
        <a href={fileUrl(post.imageKey)} target="_blank" rel="noreferrer" title="Open full size">
          <img src={fileUrl(post.imageKey)} alt={post.title} className="max-h-[420px] w-full object-cover" />
        </a>
      )}
      <div className="px-6 py-5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
          <meta.Icon className="size-3.5" /> {meta.label}
          <span className="font-normal normal-case">· {orgName} · {post.createdAt.toLocaleDateString("en-PK", dFmt)}</span>
          {post.endsAt && <span className="ml-auto rounded-full bg-(--st-amber-bg) px-2 py-0.5 text-(--st-amber-fg)">until {post.endsAt.toLocaleDateString("en-PK", dFmt)}</span>}
        </div>
        <h2 className="mt-2 text-[16px] font-semibold text-ink">{post.title}</h2>
        {(post.eventDate || post.venue) && (
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-body">
            {post.eventDate && <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5 text-muted" />{post.eventDate.toLocaleDateString("en-PK", { weekday: "short", ...dFmt })}</span>}
            {post.venue && <span className="flex items-center gap-1.5"><MapPin className="size-3.5 text-muted" />{post.venue}</span>}
          </div>
        )}
        {(post.authors || post.journal) && (
          <p className="mt-1.5 text-[12.5px] text-body">
            {post.authors && <span>{post.authors}</span>}
            {post.authors && post.journal && " · "}
            {post.journal && <span className="italic">{post.journal}</span>}
          </p>
        )}
        {post.body && <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-body">{post.body}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {post.ctaUrl && (
            <a href={post.ctaUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-[12px] font-semibold text-yellow hover:bg-navy-2">
              {post.ctaLabel || "Learn more"} →
            </a>
          )}
          {post.paperUrl && (
            <a href={post.paperUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[12px] font-semibold text-navy hover:bg-navy/5">
              Read paper <ExternalLink className="size-3" />
            </a>
          )}
          {post.regUrl && (
            <a href={post.regUrl} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold ${regOpen ? "bg-(--st-green-bd)/30 text-(--st-green-fg) hover:bg-(--st-green-bd)/50" : "border border-line text-muted"}`}>
              <ClipboardList className="size-3.5" /> {regOpen ? "Register now" : "Registration closed"}
            </a>
          )}
          {post.regDeadline && <span className="text-[11.5px] text-muted">{regOpen ? `deadline ${post.regDeadline.toLocaleDateString("en-PK", dFmt)}` : "closed"}</span>}
        </div>
      </div>
    </div>
  );
}

export default async function ProviderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const isCustomer = (session?.user as { role?: string } | undefined)?.role === "CUSTOMER";
  const p = await prisma.providerProfile.findFirst({
    where: { OR: [{ slug: id }, { id }] },
    include: {
      services: { where: { active: true, moderation: "APPROVED" }, orderBy: { createdAt: "asc" } },
      reviews: { include: { customer: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 },
      posts: { where: { active: true, OR: [{ endsAt: null }, { endsAt: { gt: NOW } }] }, orderBy: { createdAt: "desc" } },
      _count: { select: { projects: true, quotes: true } },
    },
  });
  // a supplier slug landing here (incl. via <slug>.domain subdomain) forwards to their storefront
  if (!p) {
    const s = await prisma.supplierProfile.findFirst({ where: { slug: id, status: "APPROVED" }, select: { slug: true } });
    if (s) permanentRedirect(`/suppliers/${s.slug}`);
    notFound();
  }
  if (p.status !== "APPROVED") notFound();
  // pretty URL is canonical — /partners/<cuid> forwards to /partners/<slug>
  if (p.slug && p.slug !== id) permanentRedirect(`/partners/${p.slug}`);

  const avg = p.reviews.length ? p.reviews.reduce((n, r) => n + r.rating, 0) / p.reviews.length : null;
  const accreditationList = p.accreditations?.split(",").map((a) => a.trim()).filter(Boolean) ?? [];
  const socials = [
    p.facebookUrl && { href: p.facebookUrl, label: "Facebook" },
    p.linkedinUrl && { href: p.linkedinUrl, label: "LinkedIn" },
    p.xUrl && { href: p.xUrl, label: "X" },
  ].filter(Boolean) as { href: string; label: string }[];

  const stats = [
    { label: "Services listed", value: p.services.length, Icon: TestTubes },
    { label: "Projects delivered", value: p._count.projects, Icon: FolderKanban },
    { label: "Quotes submitted", value: p._count.quotes, Icon: Quote },
    { label: "Avg. rating", value: avg ? avg.toFixed(1) : "—", Icon: Star },
  ];

  // partner-tier tab toggles — null config = all enabled, saved config = explicit set
  const tabCfg = (p.tabs as Record<string, boolean> | null) ?? null;
  const tabOn = (k: string) => p.isPartner && (tabCfg === null || tabCfg[k] === true);

  const events = p.posts.filter((x) => x.kind === "event");
  const workshops = p.posts.filter((x) => x.kind === "workshop");
  const research = p.posts.filter((x) => x.kind === "research");
  const registrations = p.posts.filter((x) => (x.kind === "event" || x.kind === "workshop") && x.regUrl && (!x.regDeadline || x.regDeadline > NOW));

  const dl = (rows: [string, React.ReactNode][]) => (
    <dl className="space-y-2.5 text-[12.5px]">
      {rows.map(([dt, dd]) => (
        <div key={dt}><dt className="text-muted">{dt}</dt><dd className="mt-0.5 font-medium text-ink">{dd}</dd></div>
      ))}
    </dl>
  );

  const contactCard = (
    <div className="card p-5">
      <h3 className="text-[14px] font-semibold text-ink">Contact</h3>
      <dl className="mt-3 space-y-2.5 text-[12.5px]">
        {p.contactPerson && <div className="flex items-center gap-2"><UserRound className="size-3.5 shrink-0 text-muted" /><span className="text-ink">{p.contactPerson}</span></div>}
        {p.address && <div className="flex items-start gap-2"><Building2 className="mt-0.5 size-3.5 shrink-0 text-muted" /><span className="text-ink">{p.address}</span></div>}
        {p.publicPhone && <div className="flex items-center gap-2"><Phone className="size-3.5 shrink-0 text-muted" /><a href={`tel:${p.publicPhone}`} className="text-(--st-blue-fg) hover:underline">{p.publicPhone}</a></div>}
        {p.publicEmail && <div className="flex items-center gap-2"><Mail className="size-3.5 shrink-0 text-muted" /><a href={`mailto:${p.publicEmail}`} className="truncate text-(--st-blue-fg) hover:underline">{p.publicEmail}</a></div>}
        {p.website && <div className="flex items-center gap-2"><Globe className="size-3.5 shrink-0 text-muted" /><a href={p.website} target="_blank" rel="noreferrer" className="truncate text-(--st-blue-fg) hover:underline">{p.website.replace(/^https?:\/\//, "")}</a></div>}
      </dl>
      {socials.length > 0 && (
        <div className="mt-3 flex gap-2 border-t border-line pt-3">
          {socials.map(({ href, label }) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}
              className="grid size-8 place-items-center rounded-full border border-line text-muted transition-colors hover:border-navy hover:text-navy">
              <svg viewBox="0 0 24 24" fill="currentColor" className="size-3.5" aria-hidden="true"><path d={SOCIAL_ICONS[label]} /></svg>
            </a>
          ))}
        </div>
      )}
      <div className="mt-3 border-t border-line pt-3 text-[11.5px] text-muted">
        To engage this facility, submit an RFQ, verified providers quote blind and you compare offers side-by-side.
      </div>
      <Link href="/dashboard/rfqs/new" className="btn-primary mt-4 w-full justify-center !py-2.5 text-[13px]">Submit an RFQ →</Link>
    </div>
  );

  const capabilitiesCard = (
    <div className="card p-5">
      <h3 className="text-[14px] font-semibold text-ink">Capabilities</h3>
      <div className="mt-3">
        {dl([
          ["Platforms", p.platforms],
          ["Sample types", p.sampleTypes],
          ["Service categories", p.serviceCategories],
          ...(p.hpcCapacity ? [["HPC capacity", <span key="h" className="flex items-center gap-1"><Cpu className="size-3.5" />{p.hpcCapacity}</span>] as [string, React.ReactNode]] : []),
        ])}
      </div>
      {accreditationList.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="flex items-center gap-1 text-[12.5px] text-muted"><Award className="size-3.5" />Accreditations</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {accreditationList.map((a) => (
              <span key={a} className="rounded-full border border-(--st-blue-bd) bg-(--st-blue-bg) px-2.5 py-1 text-[11px] font-medium text-(--st-blue-fg)">{a}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ---- Overview: FB "All" — details rail left, post feed right
  const overviewPanel = (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="space-y-5">
        <div className="card p-5">
          <h3 className="text-[14px] font-semibold text-ink">Details</h3>
          <dl className="mt-3 space-y-2.5 text-[12.5px]">
            <div className="flex items-center gap-2"><MapPin className="size-3.5 shrink-0 text-muted" /><span className="text-ink">{p.city}, Pakistan</span></div>
            {p.establishedYear && <div className="flex items-center gap-2"><CalendarDays className="size-3.5 shrink-0 text-muted" /><span className="text-ink">est. {p.establishedYear}</span></div>}
            {p.contactPerson && <div className="flex items-center gap-2"><UserRound className="size-3.5 shrink-0 text-muted" /><span className="text-ink">{p.contactPerson}</span></div>}
            {p.website && <div className="flex items-center gap-2"><Globe className="size-3.5 shrink-0 text-muted" /><a href={p.website} target="_blank" rel="noreferrer" className="truncate text-(--st-blue-fg) hover:underline">{p.website.replace(/^https?:\/\//, "")}</a></div>}
          </dl>
        </div>
        {capabilitiesCard}
        {contactCard}
      </div>
      <div className="space-y-4">
        {/* stats strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(({ label, value, Icon }) => (
            <div key={label} className="card flex items-center gap-3 px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-navy/5 text-navy"><Icon className="size-4.5" /></span>
              <div className="min-w-0">
                <div className="font-display text-[17px] font-medium leading-tight text-ink">{value}</div>
                <div className="truncate text-[10.5px] uppercase tracking-wide text-muted">{label}</div>
              </div>
            </div>
          ))}
        </div>
        {p.slug === "cas-ngs" && <CasNgsCalculator providerId={p.id} />}
        {p.posts.map((post) => <PostCard key={post.id} post={post} orgName={p.orgName} />)}
        {p.posts.length === 0 && p.slug !== "cas-ngs" && (
          <div className="card px-6 py-10 text-center text-[13px] text-muted">
            <Megaphone className="mx-auto mb-2 size-5 text-line-strong" />
            No posts yet — check the Services and About tabs for what {p.orgName} offers.
          </div>
        )}
      </div>
    </div>
  );

  // ---- About: FB-style left subnav
  const aboutTabs: { id: string; label: string; panel: React.ReactNode }[] = [
    {
      id: "intro", label: "Intro",
      panel: (
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold text-ink">Intro</h3>
          {p.tagline && <p className="mt-2 text-[13.5px] italic text-body">{p.tagline}</p>}
          {p.bio ? <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-body">{p.bio}</p>
            : !p.tagline && <p className="mt-2 text-[13px] text-muted">{p.orgName} hasn&apos;t added an intro yet.</p>}
        </div>
      ),
    },
    {
      id: "details", label: "Details",
      panel: (
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold text-ink">Organization details</h3>
          <div className="mt-3">
            {dl([
              ["Account no.", <span key="n" className="font-mono">{p.orgNo}</span>],
              ["Legal name", p.orgName],
              ["City", p.city],
              ...(p.establishedYear ? [["Established", String(p.establishedYear)] as [string, React.ReactNode]] : []),
              ...(p.contactPerson ? [["Contact person", p.contactPerson] as [string, React.ReactNode]] : []),
            ])}
          </div>
        </div>
      ),
    },
    { id: "capabilities", label: "Capabilities", panel: capabilitiesCard },
    ...(accreditationList.length ? [{
      id: "accreditations", label: "Accreditations",
      panel: (
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold text-ink">Accreditations</h3>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {accreditationList.map((a) => (
              <span key={a} className="rounded-full border border-(--st-blue-bd) bg-(--st-blue-bg) px-2.5 py-1 text-[11.5px] font-medium text-(--st-blue-fg)">{a}</span>
            ))}
          </div>
        </div>
      ),
    }] : []),
    { id: "contact", label: "Contact info", panel: contactCard },
  ];
  const aboutPanel = (
    <Suspense fallback={null}>
      <ProfileTabs variant="side" tabs={aboutTabs.map(({ id, label }) => ({ id, label }))} panels={aboutTabs.map((t) => t.panel)} />
    </Suspense>
  );

  const servicesPanel = (
    <div className="card overflow-hidden">
      <div className="border-b border-line px-6 py-4">
        <h2 className="text-[15px] font-semibold text-ink">Service catalog</h2>
        <p className="text-[12px] text-muted">Listed services &amp; starting prices, final quotes are submitted per-RFQ</p>
      </div>
      <div className="divide-y divide-line">
        {p.services.length === 0 && <p className="px-6 py-8 text-center text-[13px] text-muted">This facility hasn&apos;t listed fixed services yet, submit an RFQ for a custom quote.</p>}
        {p.services.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="min-w-0">
              <div className="text-[14px] font-medium text-ink">{s.name}</div>
              <div className="mt-0.5 text-[12px] text-muted">
                {s.category}{s.platform ? ` · ${s.platform}` : ""}{s.turnaroundDays ? ` · ~${s.turnaroundDays}d` : ""}
              </div>
              {s.description && <p className="mt-1.5 text-[12.5px] leading-relaxed text-body">{s.description}</p>}
            </div>
            {s.priceFrom != null && s.priceVisibility !== "QUOTE_ONLY" && (s.priceVisibility === "PUBLIC" || isCustomer) ? (
              <div className="text-right">
                <div className="text-[11px] text-muted">from</div>
                <div className="font-display text-[17px] font-medium text-ink">{pkr(s.priceFrom)}</div>
                {s.unit && <div className="text-[10.5px] text-muted">{s.unit}</div>}
              </div>
            ) : (
              <div className="text-right text-[11.5px] text-muted">
                {s.priceVisibility === "MEMBERS" && s.priceFrom != null && !isCustomer ? "Members-only price" : "Quote on request"}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const reviewsPanel = (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <div className="card h-fit p-6 text-center">
        <div className="font-display text-[38px] font-medium leading-none text-ink">{avg ? avg.toFixed(1) : "—"}</div>
        <div className="mt-2 flex justify-center gap-0.5">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={`size-4 ${avg && i < Math.round(avg) ? "fill-yellow text-yellow" : "text-line-strong"}`} />
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">{p.reviews.length} review{p.reviews.length === 1 ? "" : "s"} from delivered projects</p>
      </div>
      <div className="card overflow-hidden">
        <div className="divide-y divide-line">
          {p.reviews.length === 0 && <p className="px-6 py-10 text-center text-[13px] text-muted">No reviews yet.</p>}
          {p.reviews.map((r) => (
            <div key={r.id} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-ink">{r.customer.name}</span>
                <span className="flex gap-0.5">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className={`size-3.5 ${i < r.rating ? "fill-yellow text-yellow" : "text-line-strong"}`} />
                  ))}
                </span>
              </div>
              {r.comment && <p className="mt-1.5 text-[12.5px] leading-relaxed text-body">{r.comment}</p>}
              <div className="mt-1 text-[11px] text-muted">{r.createdAt.toLocaleDateString()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const kindPanel = (list: OrgPost[], empty: string) => (
    <div className="mx-auto max-w-2xl space-y-4">
      {list.length === 0
        ? <div className="card px-6 py-10 text-center text-[13px] text-muted">{empty}</div>
        : list.map((post) => <PostCard key={post.id} post={post} orgName={p.orgName} />)}
    </div>
  );

  const contactPanel = (
    <div className="mx-auto max-w-lg">
      {contactCard}
    </div>
  );

  // tab order — FB-style; partner tabs only when enabled and populated
  const tabs: { id: string; label: string; count?: number; panel: React.ReactNode }[] = [
    { id: "overview", label: "Overview", panel: overviewPanel },
    { id: "about", label: "About", panel: aboutPanel },
    { id: "services", label: "Services", count: p.services.length, panel: servicesPanel },
    ...(tabOn("events") && events.length ? [{ id: "events", label: "Events", count: events.length, panel: kindPanel(events, "No upcoming events.") }] : []),
    ...(tabOn("workshops") && workshops.length ? [{ id: "workshops", label: "Workshops", count: workshops.length, panel: kindPanel(workshops, "No workshops listed.") }] : []),
    ...(tabOn("research") && research.length ? [{ id: "research", label: "Research", count: research.length, panel: kindPanel(research, "No publications listed.") }] : []),
    ...(tabOn("registration") && registrations.length ? [{ id: "registration", label: "Registration", count: registrations.length, panel: kindPanel(registrations, "No open registrations.") }] : []),
    { id: "reviews", label: "Reviews", count: p.reviews.length || undefined, panel: reviewsPanel },
    { id: "contact", label: "Contact", panel: contactPanel },
  ];

  return (
    <main className="min-h-screen bg-paper">
      <Navbar />

      {/* hero — cover image when set, navy gradient otherwise */}
      <section className="relative overflow-hidden bg-navy">
        {p.coverKey && (
          <img src={fileUrl(p.coverKey)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/70 to-navy-2/30" />
        <div className="relative mx-auto max-w-5xl px-6 pb-12 pt-32">
          <Link href="/partners" className="inline-flex items-center gap-1.5 text-[12.5px] text-[#9fb9cd] hover:text-white">
            <ArrowLeft className="size-3.5" /> Partner network
          </Link>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              {p.logoKey ? (
                <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/20 bg-white shadow-lg">
                  <img src={fileUrl(p.logoKey)} alt={`${p.orgName} logo`} className="h-full w-full object-contain" />
                </span>
              ) : (
                <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/10 text-yellow">
                  <FlaskConical className="size-8" strokeWidth={1.6} />
                </span>
              )}
              <div>
                <h1 className="h-display on-dark !text-[2rem]">{p.orgName}</h1>
                {p.tagline && <p className="mt-0.5 text-[13px] italic text-[#c3d5e4]">{p.tagline}</p>}
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#9fb9cd]">
                  <span className="font-mono font-semibold">{p.orgNo}</span>
                  <span className="flex items-center gap-1"><MapPin className="size-3.5" />{p.city}</span>
                  {p.establishedYear && <span>· est. {p.establishedYear}</span>}
                  {p.isPartner && <span className="rounded-full bg-yellow/15 px-2 py-0.5 text-[11px] font-semibold text-yellow">Partner</span>}
                  {avg && <span className="flex items-center gap-1 text-yellow"><Star className="size-3.5 fill-yellow" />{avg.toFixed(1)} ({p.reviews.length})</span>}
                </p>
              </div>
            </div>
            <span className="flex items-center gap-1.5 rounded-full border border-(--st-green-bd)/40 bg-(--st-green-bg)/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#a9e5cb]">
              <BadgeCheck className="size-4" /> Gateway-verified*
            </span>
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <ProfileTabs tabs={tabs.map(({ id, label, count }) => ({ id, label, count }))} panels={tabs.map((t) => t.panel)} />
      </Suspense>

      <div className="mx-auto max-w-5xl px-6 pb-8">
        <p className="text-[11.5px] text-muted">
          *Verification is a platform-level review by the Gateway team, not a government accreditation or license.
        </p>
      </div>
      <Footer />
    </main>
  );
}
