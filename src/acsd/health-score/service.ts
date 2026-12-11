// ACSD - Website health score for one audit, with its trend.
import { reverse } from "remeda";
import { AuditRepository } from "@/server/features/audit/repositories/AuditRepository";
import { AppError } from "@/server/lib/errors";
import { HEALTH_SCORE_CONFIG } from "./config";
import {
  computeHealthScore,
  healthBand,
  severityTotals,
  type IssueTypeCount,
} from "./score";
import {
  issueCountsByAudit,
  listScoredAudits,
  pageCountsByAudit,
} from "./repository";

export interface AuditHealth {
  auditId: string;
  score: number | null;
  band: "poor" | "fair" | "good" | null;
  errors: number;
  warnings: number;
  notices: number;
  pagesCrawled: number;
  /** Score change since the previous completed audit of the project. */
  delta: number | null;
  previous: {
    auditId: string;
    score: number;
    completedAt: string | null;
  } | null;
  /** Oldest first, this audit last. */
  history: { auditId: string; score: number; completedAt: string | null }[];
}

export async function getAuditHealth(
  auditId: string,
  projectId: string,
): Promise<AuditHealth> {
  const audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit) throw new AppError("NOT_FOUND");

  const earlier = await listScoredAudits(projectId, audit.id, audit.startedAt);
  const ids = [audit.id, ...earlier.map((row) => row.id)];
  const [pageRows, issueRows] = await Promise.all([
    pageCountsByAudit(ids),
    issueCountsByAudit(ids),
  ]);

  const pagesOf = new Map(pageRows.map((row) => [row.auditId, row.pages]));
  const typesOf = new Map<string, IssueTypeCount[]>();
  for (const row of issueRows) {
    const list = typesOf.get(row.auditId) ?? [];
    list.push(row);
    typesOf.set(row.auditId, list);
  }
  const scoreOf = (id: string) =>
    computeHealthScore(typesOf.get(id) ?? [], pagesOf.get(id) ?? 0);

  const score = scoreOf(audit.id);
  const past = earlier.flatMap((row) => {
    const value = scoreOf(row.id);
    return value == null
      ? []
      : [{ auditId: row.id, score: value, completedAt: row.completedAt }];
  });
  const previous = past[0] ?? null;
  const history = reverse(past);
  if (score != null)
    history.push({ auditId: audit.id, score, completedAt: audit.completedAt });
  const recent = history.slice(-HEALTH_SCORE_CONFIG.historyLength);

  return {
    auditId: audit.id,
    score,
    band: score == null ? null : healthBand(score),
    ...severityTotals(typesOf.get(audit.id) ?? []),
    pagesCrawled: pagesOf.get(audit.id) ?? 0,
    delta: score != null && previous ? score - previous.score : null,
    previous,
    history: recent,
  };
}

/** One line for agents and reports. */
export function describeAuditHealth(health: AuditHealth) {
  if (health.score == null) return "";
  const trend =
    health.delta == null
      ? ""
      : `, ${health.delta >= 0 ? "+" : ""}${health.delta} since the previous audit`;
  return ` Website health score ${health.score}/100${trend} (${health.errors} errors, ${health.warnings} warnings, ${health.notices} notices on ${health.pagesCrawled} pages).`;
}
