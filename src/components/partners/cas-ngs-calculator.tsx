"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dna, Printer, Copy, Send } from "lucide-react";

type Estimate = {
  samples: number;
  coverage: number;
  yield: number;
  extra: number;
  kit: string;
  genomeGb: number;
  extraction: boolean;
  analysis: boolean;
  usable: number;
  planned: number;
  volume: number;
  pool: number;
  cells: number;
  perSample: number;
  total: number;
};

const fmt = (n: number) => n.toLocaleString("en-PK", { maximumFractionDigits: 2 });

const fieldCls =
  "w-full rounded-lg border border-(--cn-field-bd) bg-(--cn-field-bg) px-3.5 py-3 text-[13.5px] text-(--cn-ink) outline-none transition-colors focus:border-[#146f60]";
const labelCls = "mb-2 block text-[12.5px] font-semibold text-(--cn-ink)";

export function CasNgsCalculator({ providerId }: { providerId: string }) {
  const [samples, setSamples] = useState("1000");
  const [coverage, setCoverage] = useState("10");
  const [kit, setKit] = useState("rbk");
  const [yieldGb, setYieldGb] = useState("120");
  const [extra, setExtra] = useState("20");
  const [genomeGb, setGenomeGb] = useState("3.1");
  const [extraction, setExtraction] = useState(true);
  const [analysis, setAnalysis] = useState(true);
  const [res, setRes] = useState<Estimate | null>(null);
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const calculate = useCallback(async () => {
    const n = parseInt(samples, 10);
    if (!Number.isInteger(n) || n < 1 || n > 100000) { setRes(null); return; }
    controller.current?.abort();
    controller.current = new AbortController();
    setStatus("Updating estimate…");
    try {
      const r = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ samples: n, coverage: Number(coverage), yield: Number(yieldGb), extra: Number(extra), kit, genomeGb: Number(genomeGb), extraction, analysis }),
        signal: controller.current.signal,
      });
      if (!r.ok) throw new Error();
      setRes(await r.json());
      setStatus("");
    } catch (e) {
      if ((e as Error).name !== "AbortError") { setRes(null); setStatus("Unable to calculate, check the inputs."); }
    }
  }, [samples, coverage, kit, yieldGb, extra, genomeGb, extraction, analysis]);

  useEffect(() => {
    const t = setTimeout(calculate, 250);
    return () => clearTimeout(t);
  }, [calculate]);

  const copy = async () => {
    if (!res) return;
    const msg = [
      "CAS-NGS | Indicative sequencing quotation",
      `${fmt(res.samples)} samples at ${res.coverage}× coverage, ${fmt(res.genomeGb)} Gb reference`,
      res.kit === "rbk" ? "Rapid barcoding" : "Native barcoding",
      `Expected yield: ${res.yield} Gb/flow cell; allowance: ${res.extra}%`,
      `Extraction & QC: ${res.extraction ? "Included" : "Not included"}`,
      `Methylation & variant analysis: ${res.analysis ? "Included" : "Not included"}`,
      `Data: ${fmt(res.planned)} Gb/sample; ${fmt(res.volume / 1000)} Tb total`,
      `Estimated flow cells: ${fmt(res.cells)}`,
      `Price/sample: PKR ${fmt(res.perSample)}`,
      `Total: PKR ${fmt(res.total)}`,
      "Indicative budget only, subject to final CAS-NGS confirmation.",
    ].join("\n");
    try { await navigator.clipboard.writeText(msg); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };

  const rfqHref = res
    ? `/dashboard/rfqs/new?${new URLSearchParams({
        title: `Whole-genome sequencing, ${res.samples} samples at ${res.coverage}×`,
        samples: String(res.samples),
        sampleType: "HMW gDNA",
        cat: "Long-read",
        output: `Oxford Nanopore whole-genome sequencing (~${fmt(res.genomeGb)} Gb reference), ${res.coverage}× mean coverage${res.analysis ? ", methylation profiling + variant calling" : ""}${res.extraction ? ", incl. HMW DNA extraction & QC" : ""} (${res.kit === "rbk" ? "rapid" : "native"} barcoding, ~${fmt(res.cells)} flow cells)`,
        analysis: res.analysis ? "CpG methylation profiling, SNP/indel/SV calling" : "",
        budgetHint: `~PKR ${fmt(res.total)} (CAS-NGS calculator estimate)`,
        invite: providerId,
      }).toString()}`
    : "/dashboard/rfqs/new";

  return (
    <div className="cas-ngs-calc card overflow-hidden">
      {/* CAS-NGS branded header */}
      <div className="border-b border-line bg-(--cn-head-bg) px-6 py-5 sm:px-8">
        <div className="flex items-center gap-3.5">
          <span className="grid size-10 place-items-center rounded-xl bg-(--cn-badge) text-[13px] font-extrabold tracking-tight text-white">NGS</span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Whole-genome sequencing calculator</h2>
            <p className="text-[11.5px] text-muted">CAS-NGS · University of Agriculture, Faisalabad · Oxford Nanopore PromethION</p>
          </div>
        </div>
      </div>

      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-2">
        {/* inputs */}
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-x-4 gap-y-5">
            <div>
              <label className={labelCls}>Number of samples</label>
              <input type="number" min={1} max={100000} step={1} value={samples} onChange={(e) => setSamples(e.target.value)} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Target mean coverage</label>
              <select value={coverage} onChange={(e) => setCoverage(e.target.value)} className={fieldCls}>
                {[5, 10, 15, 20, 25, 30].map((c) => <option key={c} value={c}>{c}×</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Library preparation</label>
              <select value={kit} onChange={(e) => setKit(e.target.value)} className={fieldCls}>
                <option value="rbk">Rapid barcoding</option>
                <option value="nbk">Native barcoding</option>
              </select>
              <p className="mt-1.5 text-[11px] text-muted">PCR-free native DNA workflows.</p>
            </div>
            <div>
              <label className={labelCls}>Expected flow cell yield</label>
              <select value={yieldGb} onChange={(e) => setYieldGb(e.target.value)} className={fieldCls}>
                {[100, 120, 150, 180, 200].map((y) => <option key={y} value={y}>{y} Gb</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Data allowance</label>
              <select value={extra} onChange={(e) => setExtra(e.target.value)} className={fieldCls}>
                {[0, 10, 20, 30, 40].map((x) => <option key={x} value={x}>{x}%</option>)}
              </select>
              <p className="mt-1.5 text-[11px] text-muted">Reserve for filtering and barcode-balance variability.</p>
            </div>
            <div>
              <label className={labelCls}>Reference genome size (Gb)</label>
              <input type="number" min={0.001} max={50} step="any" value={genomeGb} onChange={(e) => setGenomeGb(e.target.value)} className={fieldCls} />
              <p className="mt-1.5 text-[11px] text-muted">e.g. 3.1 human, ~0.005 bacteria, 15+ wheat — up to 50 Gb.</p>
            </div>
          </div>
          <div className="space-y-3.5 border-t border-line pt-5">
            <p className={labelCls}>Services included</p>
            <label className="flex cursor-pointer items-start gap-3 text-[13px] text-ink">
              <input type="checkbox" checked={extraction} onChange={(e) => setExtraction(e.target.checked)} className="mt-0.5 accent-[#146f60]" />
              <span>HMW DNA extraction &amp; QC<span className="mt-0.5 block text-[11.5px] text-muted">Uncheck if sequencing-ready DNA will be supplied.</span></span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 text-[13px] text-ink">
              <input type="checkbox" checked={analysis} onChange={(e) => setAnalysis(e.target.checked)} className="mt-0.5 accent-[#146f60]" />
              <span>Methylation profiling &amp; variant calling<span className="mt-0.5 block text-[11.5px] text-muted">Research-grade analysis of native DNA, CpG 5mC and SNP/indel/SV discovery.</span></span>
            </label>
          </div>
        </div>

        {/* results */}
        <div>
          <div className="rounded-xl bg-[#123b36] px-6 py-5 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8fd0bf]">Indicative project quotation</p>
            <p className="mt-2 font-display text-[1.9rem] font-medium leading-none">{res ? `PKR ${fmt(res.total)}` : "—"}</p>
            <p className="mt-1.5 text-[12.5px] text-[#a8c2d8]">{res ? `PKR ${fmt(res.perSample)}` : "—"} per sample</p>
          </div>
          {res && (
            <dl className="mt-5 space-y-2.5 text-[12.5px]">
              <div className="flex justify-between"><dt className="text-muted">Target usable data / sample</dt><dd className="font-medium text-ink">{fmt(res.usable)} Gb</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Planned data / sample</dt><dd className="font-medium text-ink">{fmt(res.planned)} Gb</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Total planned data</dt><dd className="font-medium text-ink">{fmt(res.volume / 1000)} Tb</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Samples / flow cell</dt><dd className="font-medium text-ink">{res.pool ? fmt(res.pool) : "Across multiple cells"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Estimated flow cells</dt><dd className="font-medium text-ink">{fmt(res.cells)}</dd></div>
            </dl>
          )}
          {res && (
            <p className="mt-4 rounded-lg bg-(--st-blue-bg) px-3.5 py-2.5 text-[11.5px] leading-relaxed text-(--st-blue-fg)">
              {res.coverage < 20
                ? `At ${res.coverage}×, results suit exploratory cohort research. Higher coverage (20–30×) improves individual-level variant and methylation confidence.`
                : "Higher coverage supports more reliable individual-level research calls, but does not substitute for clinical validation."}
            </p>
          )}
          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            <strong>Budget estimate, not a binding quote.</strong> Subject to pilot results, DNA quality, final analysis scope and reagent availability.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button type="button" onClick={copy} disabled={!res} className="btn-outline !px-3.5 !py-2 text-[12px] disabled:opacity-50">
              <Copy className="size-3.5" /> {copied ? "Copied" : "Copy estimate"}
            </button>
            <button type="button" onClick={() => window.print()} disabled={!res} className="btn-outline !px-3.5 !py-2 text-[12px] disabled:opacity-50">
              <Printer className="size-3.5" /> Print / PDF
            </button>
          </div>
          <Link
            href={rfqHref}
            className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-[14px] font-semibold transition-colors ${res ? "bg-[#146f60] text-white hover:bg-[#0f5649]" : "pointer-events-none bg-paper-2 text-muted"}`}
          >
            <Send className="size-4" /> Submit RFQ with these specs
          </Link>
          {status && <p className="mt-3 text-[11.5px] text-muted">{status}</p>}
          <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
            <Dna className="mt-0.5 size-3.5 shrink-0" /> Research use only, no sample or patient information is collected.
          </p>
        </div>
      </div>
    </div>
  );
}
