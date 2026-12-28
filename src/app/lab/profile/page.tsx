export const instant = false

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { PageHead, StatusBadge } from "@/components/portal/ui";
import { SubscriptionCard } from "@/components/portal/subscription-card";
import { updateProviderProfile, updateProfileTabs } from "@/lib/actions/profiles";
import { SubmitButton } from "@/components/portal/submit-button";

const input = "w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-navy-3";
const label = "mb-1.5 block text-[12.5px] font-medium text-ink";

export default async function LabProfilePage() {
  const session = await requireRole("PROVIDER");
  const profile = await prisma.providerProfile.findUnique({
    where: { userId: session.user.id },
    include: { user: { select: { email: true, name: true, phone: true, subscription: true } } },
  });
  if (!profile) notFound();

  return (
    <div className="grid max-w-5xl gap-6 xl:grid-cols-[1fr_320px]">
      <div>
        <PageHead
          title="Facility profile"
          sub={`This is what the Gateway team reviews and what appears in the national registry once approved. · ${profile.orgNo}`}
          action={<StatusBadge status={profile.status} />}
        />
        <form action={updateProviderProfile} className="card space-y-5 p-6">
          <div>
            <label className={label}>Lab / facility name *</label>
            <input name="orgName" required defaultValue={profile.orgName} className={input} />
          </div>
          <div>
            <label className={label}>Tagline</label>
            <input name="tagline" defaultValue={profile.tagline ?? ""} className={input} placeholder="Building skills for next-generation genomics" />
            <p className="mt-1 text-[11px] text-muted">One line shown under your name on the public profile.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>City *</label>
              <input name="city" required defaultValue={profile.city} className={input} />
            </div>
            <div>
              <label className={label}>Established (year)</label>
              <input name="establishedYear" type="number" defaultValue={profile.establishedYear ?? ""} className={input} />
            </div>
          </div>
          <div>
            <label className={label}>Platforms / sequencers</label>
            <input name="platforms" defaultValue={profile.platforms} className={input} placeholder="Illumina NovaSeq X, ONT PromethION…" />
          </div>
          <div>
            <label className={label}>Sample types</label>
            <input name="sampleTypes" defaultValue={profile.sampleTypes} className={input} placeholder="gDNA, RNA, FFPE, PBMC…" />
          </div>
          <div>
            <label className={label}>Service categories</label>
            <input name="serviceCategories" defaultValue={profile.serviceCategories} className={input} placeholder="WGS, RNA-Seq, Epigenetics…" />
            <p className="mt-1 text-[11px] text-muted">These drive RFQ routing, keep them accurate.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>HPC capacity</label>
              <input name="hpcCapacity" defaultValue={profile.hpcCapacity ?? ""} className={input} />
            </div>
            <div>
              <label className={label}>Accreditations</label>
              <input name="accreditations" defaultValue={profile.accreditations ?? ""} className={input} placeholder="ISO 15189, CAP…" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Contact person</label>
              <input name="contactPerson" defaultValue={profile.contactPerson ?? ""} className={input} />
            </div>
            <div>
              <label className={label}>Website</label>
              <input name="website" type="text" placeholder="casngs.com" defaultValue={profile.website ?? ""} className={input} />
            </div>
          </div>
          <div>
            <label className={label}>Bio</label>
            <textarea name="bio" rows={4} defaultValue={profile.bio ?? ""} className={input} />
          </div>
          <div className="rounded-xl border border-line bg-paper-2 p-4">
            <h3 className="text-[13.5px] font-semibold text-ink">Public presence</h3>
            <p className="mb-3 mt-0.5 text-[11.5px] text-muted">Shown in the contact card on your public profile and subdomain.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Public phone</label>
                <input name="publicPhone" type="tel" defaultValue={profile.publicPhone ?? ""} className={input} placeholder="+92 300 0000000" />
              </div>
              <div>
                <label className={label}>Public email</label>
                <input name="publicEmail" type="email" defaultValue={profile.publicEmail ?? ""} className={input} />
              </div>
            </div>
            <div className="mt-4">
              <label className={label}>Address</label>
              <input name="address" defaultValue={profile.address ?? ""} className={input} placeholder="Building, campus, street…" />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className={label}>Facebook</label>
                <input name="facebookUrl" defaultValue={profile.facebookUrl ?? ""} className={input} placeholder="facebook.com/…" />
              </div>
              <div>
                <label className={label}>LinkedIn</label>
                <input name="linkedinUrl" defaultValue={profile.linkedinUrl ?? ""} className={input} placeholder="linkedin.com/company/…" />
              </div>
              <div>
                <label className={label}>X (Twitter)</label>
                <input name="xUrl" defaultValue={profile.xUrl ?? ""} className={input} placeholder="x.com/…" />
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-paper-2 p-4">
            <h3 className="text-[13.5px] font-semibold text-ink">Branding</h3>
            <p className="mb-3 mt-0.5 text-[11.5px] text-muted">Logo sits in your profile header, the cover image is the banner behind it.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-[11.5px] font-medium text-muted">Logo {profile.logoKey && <a href={`/api/files/${profile.logoKey}?inline=1`} target="_blank" rel="noopener noreferrer" className="text-blue hover:underline">(current)</a>}</span>
                <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="w-full text-[12px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-navy file:px-3.5 file:py-1.5 file:text-[11.5px] file:font-semibold file:text-yellow hover:file:bg-navy-2" />
              </div>
              <div>
                <span className="mb-1 block text-[11.5px] font-medium text-muted">Cover banner {profile.coverKey && <a href={`/api/files/${profile.coverKey}?inline=1`} target="_blank" rel="noopener noreferrer" className="text-blue hover:underline">(current)</a>}</span>
                <input name="cover" type="file" accept="image/png,image/jpeg,image/webp" className="w-full text-[12px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-navy file:px-3.5 file:py-1.5 file:text-[11.5px] file:font-semibold file:text-yellow hover:file:bg-navy-2" />
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-paper-2 p-4">
            <h3 className="text-[13.5px] font-semibold text-ink">Payout bank account</h3>
            <p className="mb-3 mt-0.5 text-[11.5px] text-muted">Where Syntax settles your earnings, admin sees this when scheduling payouts.</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={label}>Account title</label>
                <input name="bankTitle" defaultValue={profile.bankTitle ?? ""} className={input} />
              </div>
              <div>
                <label className={label}>Bank name</label>
                <input name="bankName" defaultValue={profile.bankName ?? ""} className={input} />
              </div>
              <div>
                <label className={label}>IBAN / account no</label>
                <input name="bankIban" defaultValue={profile.bankIban ?? ""} className={input} />
              </div>
            </div>
          </div>
          <SubmitButton className="btn-secondary !py-2.5">Save profile</SubmitButton>
        </form>

        {profile.isPartner && (
          <form action={updateProfileTabs} className="card mt-6 space-y-4 p-6">
            <div>
              <h3 className="text-[13.5px] font-semibold text-ink">Page sections</h3>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Partner tabs on your public profile — sections show only when they have live content.
                Expired posts hide automatically; delete them anytime from Posts &amp; events.
              </p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                ["events", "Events — upcoming & past events"],
                ["workshops", "Workshops — trainings you run"],
                ["research", "Research — published papers"],
                ["registration", "Registration — open sign-ups"],
              ].map(([key, text]) => {
                const cfg = (profile.tabs as Record<string, boolean> | null) ?? null;
                const checked = cfg === null || cfg[key] === true;
                return (
                  <label key={key} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3.5 py-2.5 text-[13px] text-body hover:bg-paper-2">
                    <input type="checkbox" name="tab" value={key} defaultChecked={checked} className="size-4 accent-navy" />
                    {text}
                  </label>
                );
              })}
            </div>
            <SubmitButton className="btn-secondary !py-2.5">Save sections</SubmitButton>
          </form>
        )}
      </div>
      <div className="space-y-5">
        <SubscriptionCard sub={profile.user.subscription} />
        <div className="card p-5">
          <h3 className="text-[14px] font-semibold text-ink">Account</h3>
          <dl className="mt-3 space-y-2 text-[12.5px]">
            <div className="flex justify-between"><dt className="text-muted">Contact</dt><dd className="text-ink">{profile.user.email}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Phone</dt><dd className="text-ink">{profile.user.phone ?? "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Verified on</dt><dd className="text-ink">{profile.verifiedAt?.toLocaleDateString() ?? "Pending"}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}
