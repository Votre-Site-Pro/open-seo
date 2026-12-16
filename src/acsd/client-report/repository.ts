// ACSD - client report settings per project (the client logo).
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { acsdClientReport } from "@/db/acsd.schema";

// The client's logo. The sending columns of this table are no longer used:
// reports are scheduled one by one (./schedules.ts).
export type ClientReportSettings = {
  logo: string | null;
  logoSource: string | null;
};

const DEFAULTS: ClientReportSettings = {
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
