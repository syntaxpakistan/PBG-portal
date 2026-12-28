"use client";

import { useSearchParams } from "next/navigation";

type Tab = { id: string; label: string; count?: number };

/**
 * Facebook-style tab bar — client-side switching (works on partner subdomains),
 * driven by ?tab=<id> so a tab can be linked directly.
 * variant="side" renders the same pattern as a vertical left menu (About page).
 */
export function ProfileTabs({ tabs, panels, variant = "top" }: { tabs: Tab[]; panels: React.ReactNode[]; variant?: "top" | "side" }) {
  const sp = useSearchParams();
  const param = variant === "side" ? "sec" : "tab";
  const idx = tabs.findIndex((t) => t.id === sp.get(param));
  const active = idx >= 0 ? idx : 0;

  const select = (i: number) => {
    const url = new URL(window.location.href);
    if (i === 0) url.searchParams.delete(param);
    else url.searchParams.set(param, tabs[i].id);
    window.history.pushState(null, "", url);
  };

  if (variant === "side") {
    return (
      <div className="grid gap-6 sm:grid-cols-[210px_1fr]">
        <nav className="flex flex-col gap-1 sm:border-r sm:border-line sm:pr-4">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              onClick={() => select(i)}
              className={`rounded-lg px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-colors ${
                i === active ? "bg-navy/8 text-navy font-semibold" : "text-body hover:bg-navy/5"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">{panels[active]}</div>
      </div>
    );
  }

  return (
    <>
      {/* FB-style tab bar under the hero */}
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-6">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              onClick={() => select(i)}
              className={`relative shrink-0 px-4 py-3 text-[13.5px] font-medium transition-colors ${
                i === active ? "text-navy" : "text-muted hover:text-body"
              }`}
            >
              {t.label}
              {t.count != null && <span className="ml-1.5 text-[11px] text-muted">{t.count}</span>}
              {i === active && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-navy" />}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-6 py-8">{panels[active]}</div>
    </>
  );
}
