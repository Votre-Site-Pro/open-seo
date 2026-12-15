// ACSD - client report settings per project.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { acsdClientReport } from "@/db/acsd.schema";
import type { ReportLanguage } from "./render";

export type ClientReportSettings = {
  enabled: boolean;
  emails: string[];
  language: ReportLanguage;
  logo: string | null;
  logoSource: string | null;
};

const DEFAULTS: ClientReportSettings = {
  enabled: false,
  emails: [],
  language: "fr",
  logo: null,
  logoSource: null,
};

export async function getSettings(
  projectId: string,
): Promise<ClientReportSettings> {
  const [row] = await db
    .select()
    .from(acsdClientReport)
    .where(eq(acsdClientReport.projectId, projectId))
    .limit(1);
  if (!row) return DEFAULTS;
  return {
    enabled: row.enabled,
    emails: row.emails.split(",").filter(Boolean),
    language: row.language === "en" ? "en" : "fr",
    logo: row.logo,
    logoSource: row.logoSource,
  };
}

export async function saveSettings(
  projectId: string,
  changes: Partial<ClientReportSettings>,
) {
  const next = { ...(await getSettings(projectId)), ...changes };
  const values = {
    enabled: next.enabled,
    emails: next.emails.join(","),
    language: next.language,
    logo: next.logo,
    logoSource: next.logoSource,
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(acsdClientReport)
    .values({ projectId, ...values })
    .onConflictDoUpdate({ target: acsdClientReport.projectId, set: values });
  return next;
}

export async function enabledProjectIds() {
  const rows = await db
    .select({ projectId: acsdClientReport.projectId })
    .from(acsdClientReport)
    .where(eq(acsdClientReport.enabled, true));
  return rows.map((row) => row.projectId);
}
