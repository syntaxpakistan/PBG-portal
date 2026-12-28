"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { GENOMEX_PROMO_END } from "@/components/partners/genomex-training";

const STORAGE_KEY = "pbg-promo-genomex-wgs-jan27";
const SHOW_AFTER_MS = 1200;
const EVENT_END = GENOMEX_PROMO_END; // stop promoting once the event is over

export function PromoPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (Date.now() >= EVENT_END) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === "1") return;
    } catch { /* storage unavailable, show anyway */ }
    const t = setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);

  const dismiss = useCallback(() => {
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch {}
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, dismiss]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GenomeX BioSkills — three-day hands-on training announcement"
      className="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6"
    >
      <button aria-label="Close announcement" onClick={dismiss} className="absolute inset-0 cursor-default bg-navy/80 backdrop-blur-sm" />

      <div className="relative w-auto max-w-[94vw]">
        <button
          onClick={dismiss}
          aria-label="Close"
          className="absolute -right-2.5 -top-2.5 z-10 grid size-10 place-items-center rounded-full bg-navy text-white shadow-lg transition-transform hover:scale-105"
        >
          <X className="size-5" />
        </button>

        <a
          href="/promo/genomex-wgs-training-jan2027.jpg"
          target="_blank"
          rel="noreferrer"
          title="Open full size"
          className="block overflow-hidden rounded-2xl shadow-2xl"
        >
          <Image
            src="/promo/genomex-wgs-training-jan2027.jpg"
            alt="GenomeX BioSkills — three days hands-on training on whole genome sequencing and bioinformatic analysis, 18–20 January 2027 at University of Agriculture Faisalabad. Registration deadline 12 January 2027."
            width={853}
            height={1280}
            priority
            className="h-[78vh] w-auto max-w-[94vw] object-contain"
          />
        </a>

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[11.5px] leading-snug text-white/80">
            GenomeX BioSkills · UAF Faisalabad · Register by <strong className="text-yellow">12 Jan 2027</strong> · tap image for full size
          </p>
          <Link
            href="/partners/genomex"
            onClick={dismiss}
            className="shrink-0 rounded-full bg-yellow px-4 py-2 text-[12px] font-bold text-navy transition-transform hover:scale-105"
          >
            View GenomeX →
          </Link>
        </div>
      </div>
    </div>
  );
}
