// ACSD - Website health score: 100 x (1 - weighted share of affected pages).
import {
  CRAWL_STOP_ISSUE_TYPES,
  type IssueSeverity,
} from "@/shared/audit-issues";
import { HEALTH_SCORE_CONFIG } from "./config";

export interface IssueTypeCount {
  issueType: string;
  severity: IssueSeverity;
  /** Issue rows (what the audit page counts). */
  rows: number;
  /** Distinct pages affected (what the score uses). */
  pages: number;
}

export type HealthBand = "poor" | "fair" | "good";

// Crawl-stop notes say the report is partial; they say nothing about the site.
const NOT_SCORED = new Set<string>(CRAWL_STOP_ISSUE_TYPES);

export function computeHealthScore(
  types: IssueTypeCount[],
  pageCount: number,
): number | null {
  if (pageCount <= 0) return null;
  const { weights, capPerIssueType } = HEALTH_SCORE_CONFIG;
  let penalty = 0;
  for (const type of types) {
    if (NOT_SCORED.has(type.issueType)) continue;
    const weight = weights[type.severity] ?? 0;
    if (weight === 0) continue;
    penalty += weight * Math.min(type.pages / pageCount, capPerIssueType);
  }
  return Math.round(100 * Math.max(0, 1 - penalty));
}

export function healthBand(score: number): HealthBand {
  const { bands } = HEALTH_SCORE_CONFIG;
  if (score >= bands.good) return "good";
  if (score >= bands.fair) return "fair";
  return "poor";
}

export function severityTotals(types: IssueTypeCount[]) {
  const totals = { errors: 0, warnings: 0, notices: 0 };
  for (const type of types) {
    if (type.severity === "critical") totals.errors += type.rows;
    else if (type.severity === "warning") totals.warnings += type.rows;
    else totals.notices += type.rows;
  }
  return totals;
}
