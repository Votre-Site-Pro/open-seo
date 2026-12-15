// ACSD - client report templates, like SE Ranking's: each one is a set of
// pages. The cover, the closing page and the thank-you page are always in.
export type Section =
  | "summary"
  | "analytics"
  | "traffic"
  | "pages"
  | "queries"
  | "trend"
  | "keywords"
  | "competitors"
  | "audit"
  | "issues";

export const REPORT_TEMPLATES = {
  seo: {
    name: "SEO report",
    fr: "Rapport SEO complet",
    en: "Full SEO report",
    sections: [
      "summary",
      "analytics",
      "traffic",
      "pages",
      "queries",
      "trend",
      "keywords",
      "competitors",
      "audit",
      "issues",
    ],
  },
  "rankings-traffic": {
    name: "Monthly report: rankings & traffic",
    fr: "Rapport mensuel : positions et trafic",
    en: "Monthly report: rankings & traffic",
    sections: ["summary", "traffic", "pages", "queries", "trend", "keywords"],
  },
  "rankings-overview": {
    name: "Rankings overview",
    fr: "Vos positions sur Google",
    en: "Your Google rankings",
    sections: ["trend", "keywords"],
  },
  "rankings-competitors": {
    name: "Rankings & competitors",
    fr: "Positions et concurrents",
    en: "Rankings & competitors",
    sections: ["trend", "keywords", "competitors"],
  },
  "competitor-overview": {
    name: "Competitor overview",
    fr: "Vos concurrents sur Google",
    en: "Your competitors on Google",
    sections: ["competitors"],
  },
  "traffic-overview": {
    name: "Traffic overview",
    fr: "Votre trafic",
    en: "Your traffic",
    sections: ["summary", "analytics", "traffic", "pages", "queries"],
  },
  "organic-traffic": {
    name: "Organic traffic",
    fr: "Vos visites depuis Google",
    en: "Your visits from Google",
    sections: ["summary", "traffic", "pages", "queries"],
  },
  "rankings-audit": {
    name: "Rankings & website audit",
    fr: "Positions et santé du site",
    en: "Rankings & website health",
    sections: ["trend", "keywords", "audit", "issues"],
  },
  "audit-overview": {
    name: "Website audit overview",
    fr: "Santé technique du site",
    en: "Website health",
    sections: ["audit"],
  },
  "audit-issues": {
    name: "Website audit issues",
    fr: "Problèmes techniques du site",
    en: "Website issues",
    sections: ["audit", "issues"],
  },
} satisfies Record<
  string,
  { name: string; fr: string; en: string; sections: Section[] }
>;

export type TemplateId = keyof typeof REPORT_TEMPLATES;

export const TEMPLATE_IDS = [
  "seo",
  "rankings-traffic",
  "rankings-overview",
  "rankings-competitors",
  "competitor-overview",
  "traffic-overview",
  "organic-traffic",
  "rankings-audit",
  "audit-overview",
  "audit-issues",
] as const satisfies readonly TemplateId[];

// Values saved before templates existed.
const LEGACY: Record<string, TemplateId> = {
  both: "seo",
  traffic: "traffic-overview",
  rankings: "rankings-competitors",
};

export function templateId(value: string | null | undefined): TemplateId {
  const known = TEMPLATE_IDS.find((id) => id === value);
  if (known) return known;
  return (value && LEGACY[value]) || "seo";
}

export function hasSection(id: TemplateId, section: Section) {
  return (REPORT_TEMPLATES[id].sections as Section[]).includes(section);
}
