export const PLANS = {
  BASIC: {
    price: 50000,
    termYears: 1,
    label: "Partner",
    tagline: "Verified partner access to the Gateway",
    features: [
      "Verified listing in the national registry",
      "Sealed quotes on routed RFQs",
      "Project messaging & document exchange",
      "Result delivery through Gateway",
    ],
  },
} as const;

export type PlanKey = keyof typeof PLANS;

/** plan definition by key, falls back to BASIC for unknown/legacy values */
export const planDef = (key: string) => PLANS[key as PlanKey] ?? PLANS.BASIC;

// same plan, supplier-relevant wording, the plan pickers show these instead
// of the lab-centric feature list when the registrant is a supplier
export const SUPPLIER_FEATURES: Record<PlanKey, string[]> = {
  BASIC: [
    "Verified listing in the national registry",
    "Product catalogue on the moderated marketplace",
    "Direct buyer enquiries & order offers",
    "Escrow-protected payment collection",
  ],
};

export const planTermLabel = (key: string) => {
  const p = planDef(key);
  return `${p.termYears} year${p.termYears > 1 ? "s" : ""}`;
};

export const planTermMs = (key: string) => planDef(key).termYears * 365 * 864e5;

// what each plan actually unlocks, enforced in lib/entitlements.ts + actions
export const PLAN_FLAGS: Record<PlanKey, {
  priorityRouting: boolean;   // PRO+ see every capability-matched RFQ, not just text matches
  featuredBadge: boolean;     // highlighted in the public registry
  analytics: boolean;         // /lab/analytics dashboard
  dedicatedManager: boolean;  // ELITE, named Gateway contact
}> = {
  BASIC: { priorityRouting: false, featuredBadge: false, analytics: false, dedicatedManager: false },
};

export const GRACE_DAYS = 7; // paid-through expiry + grace before lockdown

export const ORG_TYPES = [
  "University",
  "Hospital / Clinical",
  "Research Institute",
  "Agri / Livestock",
  "Pharma / Industry",
  "Individual researcher",
];
