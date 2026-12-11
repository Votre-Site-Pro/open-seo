// ACSD - reads for the health score. Every query is scoped to one project.
import { and, count, countDistinct, desc, eq, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { auditIssues, auditPages, audits } from "@/db/schema";
import { AuditStatus } from "@/shared/audit-status";
import { HEALTH_SCORE_CONFIG } from "./config";

/** This audit plus the project's earlier completed audits, newest first. */
export async function listScoredAudits(
  projectId: string,
  auditId: string,
  startedAt: string,
) {
  const earlier = await db
    .select({
      id: audits.id,
      startedAt: audits.startedAt,
      completedAt: audits.completedAt,
    })
    .from(audits)
    .where(
      and(
        eq(audits.projectId, projectId),
        eq(audits.status, AuditStatus.Completed),
        lte(audits.startedAt, startedAt),
      ),
    )
    .orderBy(desc(audits.startedAt))
    .limit(HEALTH_SCORE_CONFIG.historyLength + 1);
  return earlier.filter((row) => row.id !== auditId);
}

export async function pageCountsByAudit(auditIds: string[]) {
  if (auditIds.length === 0) return [];
  return db
    .select({ auditId: auditPages.auditId, pages: count() })
    .from(auditPages)
    .where(inArray(auditPages.auditId, auditIds))
    .groupBy(auditPages.auditId);
}

export async function issueCountsByAudit(auditIds: string[]) {
  if (auditIds.length === 0) return [];
  return db
    .select({
      auditId: auditIssues.auditId,
      issueType: auditIssues.issueType,
      severity: auditIssues.severity,
      rows: count(),
      pages: countDistinct(auditIssues.pageUrl),
    })
    .from(auditIssues)
    .where(inArray(auditIssues.auditId, auditIds))
    .groupBy(auditIssues.auditId, auditIssues.issueType, auditIssues.severity);
}
