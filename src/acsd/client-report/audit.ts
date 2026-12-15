// ACSD - website audit part of the client report: health score of the latest
// completed audit, its trend, and the issues that touch the most pages.
import { sortBy } from "remeda";
import { getAuditHealth } from "@/acsd/health-score/service";
import { issueCountsByAudit } from "@/acsd/health-score/repository";
import { AuditRepository } from "@/server/features/audit/repositories/AuditRepository";
import { AuditStatus } from "@/shared/audit-status";
import { getIssueDescriptor } from "@/shared/audit-issues";

export type AuditPart = {
  score: number | null;
  errors: number;
  warnings: number;
  notices: number;
  pagesCrawled: number;
  delta: number | null;
  completedAt: string | null;
  history: { score: number; completedAt: string | null }[];
  issues: { title: string; severity: string; pages: number }[];
};

export async function buildAudit(projectId: string): Promise<AuditPart | null> {
  const audits = await AuditRepository.getAuditsByProject(projectId);
  const audit = audits.find((row) => row.status === AuditStatus.Completed);
  if (!audit) return null;
  const health = await getAuditHealth(audit.id, projectId);
  const rows = await issueCountsByAudit([audit.id]);
  const issues = sortBy(
    rows.filter((row) => row.severity !== "info"),
    [(row) => (row.severity === "critical" ? 0 : 1), "asc"],
    [(row) => row.pages, "desc"],
  )
    .slice(0, 10)
    .map((row) => ({
      title: getIssueDescriptor(row.issueType)?.title ?? row.issueType,
      severity: row.severity,
      pages: row.pages,
    }));
  return {
    score: health.score,
    errors: health.errors,
    warnings: health.warnings,
    notices: health.notices,
    pagesCrawled: health.pagesCrawled,
    delta: health.delta,
    completedAt: audit.completedAt ?? null,
    history: health.history.map((point) => ({
      score: point.score,
      completedAt: point.completedAt,
    })),
    issues,
  };
}
