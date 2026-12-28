import { NextResponse } from "next/server";

type EstimateInput = {
  samples: number;
  coverage: number;
  yield: number;
  extra: number;
  kit: string;
  genomeGb: number;
  extraction: boolean;
  analysis: boolean;
};

// CAS-NGS (UAF) PromethION human-genome pipeline rates — server-side only,
// never shipped to the browser (provisional commercial rates per CAS-NGS handoff).
const FLOW_CELL_COST = 394976.25; // PKR per PromethION flow cell
const PREP_COST: Record<string, number> = {
  rbk: 19042.38983333332, // Rapid barcoding, per sample
  nbk: 65614.84816666663, // Native barcoding, per sample
};
const EXTRACTION_COST = 5000; // HMW DNA extraction & QC, per sample
const ANALYSIS_COST = 15000; // methylation + variant analysis, per sample
const OVERHEAD = 1.15;
// genome size is caller-supplied (0.001–50 Gb covers bacteria → large plant genomes);
// missing/blank falls back to the human reference
const DEFAULT_GENOME_GB = 3.1;

function estimate(d: EstimateInput) {
  const samples = Number(d.samples);
  const coverage = Number(d.coverage);
  const yieldGb = Number(d.yield);
  const extra = Number(d.extra);
  const kit = d.kit;
  const genomeGb = d.genomeGb == null ? DEFAULT_GENOME_GB : Number(d.genomeGb);
  if (
    !Number.isInteger(samples) || samples < 1 || samples > 100000 ||
    ![5, 10, 15, 20, 25, 30].includes(coverage) ||
    ![100, 120, 150, 180, 200].includes(yieldGb) ||
    ![0, 10, 20, 30, 40].includes(extra) ||
    !["rbk", "nbk"].includes(kit) ||
    !(genomeGb > 0) || genomeGb > 50 ||
    typeof d.extraction !== "boolean" ||
    typeof d.analysis !== "boolean"
  ) throw new Error("Invalid input");

  const usable = genomeGb * coverage;
  const planned = usable * (1 + extra / 100);
  const volume = samples * planned;
  const pool = Math.floor((yieldGb + 1e-8) / planned);
  const cells = pool ? Math.ceil(samples / pool) : Math.ceil(volume / yieldGb);
  const prep = PREP_COST[kit];
  const subtotal = cells * FLOW_CELL_COST + samples * (prep + (d.extraction ? EXTRACTION_COST : 0) + (d.analysis ? ANALYSIS_COST : 0));
  const perSample = Math.ceil((subtotal * OVERHEAD / samples) / 5000) * 5000;

  return { samples, coverage, yield: yieldGb, extra, kit, genomeGb, extraction: d.extraction, analysis: d.analysis, usable, planned, volume, pool, cells, perSample, total: perSample * samples };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json(estimate(body), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Invalid calculator input" }, { status: 400 });
  }
}
