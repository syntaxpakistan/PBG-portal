import Image from "next/image";
import { GraduationCap, CalendarDays, MapPin, Banknote, ExternalLink } from "lucide-react";

// promo expires with the event (training runs 18–20 Jan 2027)
export const GENOMEX_PROMO_END = new Date("2027-01-21T00:00:00+05:00").getTime();
const promoActive = Date.now() < GENOMEX_PROMO_END;

export function GenomexTraining() {
  if (!promoActive) return null;
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-navy text-yellow">
            <GraduationCap className="size-5" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Upcoming hands-on training</h2>
            <p className="text-[11.5px] text-muted">GenomeX BioSkills · Learn · Practice · Innovate</p>
          </div>
        </div>
        <span className="rounded-full bg-(--st-amber-bg) px-3 py-1.5 text-[11px] font-semibold text-(--st-amber-fg)">
          Register by 12 Jan 2027
        </span>
      </div>

      <div className="p-5 sm:p-6">
        <a
          href="/promo/genomex-wgs-training-jan2027.jpg"
          target="_blank"
          rel="noreferrer"
          title="Open full-size poster"
          className="mx-auto block max-w-xl overflow-hidden rounded-xl border border-line shadow-sm transition-transform hover:scale-[1.01]"
        >
          <Image
            src="/promo/genomex-wgs-training-jan2027.jpg"
            alt="GenomeX BioSkills — three days hands-on training on whole genome sequencing and bioinformatic analysis"
            width={853}
            height={1280}
            className="h-auto w-full"
          />
        </a>

        <dl className="mt-5 grid grid-cols-1 gap-3 text-[12.5px] sm:grid-cols-3">
          <div className="flex items-start gap-2.5 rounded-lg bg-paper-2 px-3.5 py-3">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted" />
            <div>
              <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Dates</dt>
              <dd className="mt-0.5 font-medium text-ink">18–20 Jan 2027 <span className="text-muted">(tentative)</span></dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-lg bg-paper-2 px-3.5 py-3">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted" />
            <div>
              <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Venue</dt>
              <dd className="mt-0.5 font-medium text-ink">CAS-AFS, University of Agriculture Faisalabad</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-lg bg-paper-2 px-3.5 py-3">
            <Banknote className="mt-0.5 size-4 shrink-0 text-muted" />
            <div>
              <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Fee</dt>
              <dd className="mt-0.5 font-medium text-ink">PKR 15,000 – 35,000 <span className="text-muted">by category</span></dd>
            </div>
          </div>
        </dl>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11.5px] text-muted">
          <ExternalLink className="size-3.5" /> Tap the poster to open it full size · Contact: nazish_annum@uaf.edu.pk · +92 336 6417895
        </p>
      </div>
    </div>
  );
}
