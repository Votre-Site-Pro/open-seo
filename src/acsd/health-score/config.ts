// ACSD - Website health score settings (SE Ranking style). Change weights here only.
import type { IssueSeverity } from "@/shared/audit-issues";

export const HEALTH_SCORE_CONFIG = {
  // How much one affected page counts, by severity. Notices are shown, not scored.
  weights: { critical: 1, warning: 0.5, info: 0 } satisfies Record<
    IssueSeverity,
    number
  >,
  // Most one issue type can take off, as a share of pages (0.1 = 10 points
  // at weight 1), so one site-wide issue can't zero the score on its own.
  capPerIssueType: 0.1,
  // Gauge colours: below `fair` red, below `good` amber, else green.
  bands: { fair: 50, good: 80 },
  // How many past audits the trend line shows.
  historyLength: 12,
} as const;
