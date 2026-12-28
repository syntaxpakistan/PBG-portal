export const instant = false

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { PageHead } from "@/components/portal/ui";
import { SubmitButton } from "@/components/portal/submit-button";
import { createOrgPost, setPostActive, deletePost } from "@/lib/actions/profiles";
import { Megaphone, Trash2, Eye, EyeOff, CalendarDays, GraduationCap, BookOpen } from "lucide-react";

const input = "w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-navy-3";
const label = "mb-1.5 block text-[12.5px] font-medium text-ink";

const KINDS: Record<string, { label: string; Icon: typeof Megaphone }> = {
  announcement: { label: "Announcement", Icon: Megaphone },
  event: { label: "Event", Icon: CalendarDays },
  workshop: { label: "Workshop", Icon: GraduationCap },
  research: { label: "Research paper", Icon: BookOpen },
};

export default async function PostsPage() {
  const session = await requireRole("PROVIDER");
  const profile = await prisma.providerProfile.findUnique({
    where: { userId: session.user.id },
    include: { posts: { orderBy: { createdAt: "desc" } } },
  });
  if (!profile) notFound();

  if (!profile.isPartner) {
    return (
      <div className="max-w-2xl">
        <PageHead title="Posts & events" sub="Announcements, events, workshops and research on your public profile." />
        <div className="card px-6 py-12 text-center">
          <Megaphone className="mx-auto size-8 text-line-strong" />
          <h2 className="mt-3 text-[15px] font-semibold text-ink">Partner-tier feature</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] text-muted">
            Publishing posts, events and workshops is available to Gateway partners.
            Contact the Gateway team if you&apos;d like partner status for {profile.orgName}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <PageHead
        title="Posts & events"
        sub="Announcements, events, workshops and research papers on your public profile — they show on your partner page and subdomain."
      />

      <form action={createOrgPost} className="card space-y-4 p-6">
        <h2 className="text-[14px] font-semibold text-ink">New post</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>Type *</label>
            <select name="kind" required className={input} defaultValue="announcement">
              {Object.entries(KINDS).map(([k, { label }]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>Title *</label>
            <input name="title" required className={input} placeholder="Three-day hands-on training — WGS & bioinformatics" />
          </div>
        </div>
        <div>
          <label className={label}>Details</label>
          <textarea name="body" rows={3} className={input} placeholder="Dates, venue, fees, registration info…" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1 block text-[11.5px] font-medium text-muted">Banner image (poster/flyer)</span>
            <input name="image" type="file" accept="image/png,image/jpeg,image/webp" className="w-full text-[12px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-navy file:px-3.5 file:py-1.5 file:text-[11.5px] file:font-semibold file:text-yellow hover:file:bg-navy-2" />
          </div>
          <div>
            <label className={label}>Hide after (optional)</label>
            <input name="endsAt" type="date" className={input} />
            <p className="mt-1 text-[11px] text-muted">Auto-hides after this date — e.g. the day the event ends.</p>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-paper-2 p-4">
          <h3 className="text-[13px] font-semibold text-ink">For events &amp; workshops</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Event date</label>
              <input name="eventDate" type="date" className={input} />
            </div>
            <div>
              <label className={label}>Venue</label>
              <input name="venue" className={input} placeholder="CAS-AFS, University of Agriculture Faisalabad" />
            </div>
            <div>
              <label className={label}>Registration link (Google Form etc.)</label>
              <input name="regUrl" type="url" className={input} placeholder="https://forms.gle/…" />
            </div>
            <div>
              <label className={label}>Registration deadline</label>
              <input name="regDeadline" type="date" className={input} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-paper-2 p-4">
          <h3 className="text-[13px] font-semibold text-ink">For research papers</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Authors</label>
              <input name="authors" className={input} placeholder="Asghar W., Annum N., …" />
            </div>
            <div>
              <label className={label}>Journal / venue</label>
              <input name="journal" className={input} placeholder="Nature Biotechnology, 2026" />
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Paper link (DOI / journal URL)</label>
              <input name="paperUrl" type="url" className={input} placeholder="https://doi.org/…" />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>Button label</label>
            <input name="ctaLabel" className={input} placeholder="Register / Learn more" />
          </div>
          <div>
            <label className={label}>Button link</label>
            <input name="ctaUrl" type="url" className={input} placeholder="https://…" />
          </div>
        </div>
        <SubmitButton className="btn-secondary !py-2.5">Publish</SubmitButton>
      </form>

      <div className="mt-6 space-y-3">
        {profile.posts.length === 0 && (
          <div className="card px-6 py-10 text-center">
            <Megaphone className="mx-auto size-8 text-line-strong" />
            <p className="mt-3 text-[13px] text-muted">No posts yet — publish your first above.</p>
          </div>
        )}
        {profile.posts.map((a) => {
          const meta = KINDS[a.kind] ?? KINDS.announcement;
          return (
            <div key={a.id} className="card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <meta.Icon className="size-3.5 shrink-0 text-muted" />
                  <span className="truncate text-[13.5px] font-medium text-ink">{a.title}</span>
                  <span className="rounded-full bg-navy/8 px-2 py-0.5 text-[10.5px] font-semibold text-navy">{meta.label}</span>
                  {a.active
                    ? <span className="rounded-full bg-(--st-green-bg) px-2 py-0.5 text-[10.5px] font-semibold text-(--st-green-fg)">live</span>
                    : <span className="rounded-full bg-paper-2 px-2 py-0.5 text-[10.5px] font-semibold text-muted">hidden</span>}
                </div>
                <div className="mt-0.5 text-[11.5px] text-muted">
                  {a.endsAt ? `until ${a.endsAt.toLocaleDateString()}` : "no end date"} · posted {a.createdAt.toLocaleDateString()}
                  {a.imageKey && <> · <a href={`/api/files/${a.imageKey}?inline=1`} target="_blank" rel="noopener noreferrer" className="text-blue hover:underline">image</a></>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <form action={setPostActive}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="active" value={a.active ? "0" : "1"} />
                  <button type="submit" title={a.active ? "Hide" : "Show"} className="grid size-8 place-items-center rounded-full border border-line text-muted hover:text-ink">
                    {a.active ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </form>
                <form action={deletePost}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" title="Delete" className="grid size-8 place-items-center rounded-full border border-line text-muted hover:border-(--st-red-bd) hover:text-(--st-red-fg)">
                    <Trash2 className="size-3.5" />
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
