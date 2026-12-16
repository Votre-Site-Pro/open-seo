// ACSD - scheduled client reports: each one is a template sent weekly (on a
// weekday) or monthly (on a day of the month), in one language, to the
// client's addresses.
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { acsdClientReportSchedule } from "@/db/acsd.schema";
import type { Frequency } from "./period";
import type { ReportLanguage } from "./render";
import { templateId, type TemplateId } from "./templates";

export type Schedule = {
  id: string;
  projectId: string;
  template: TemplateId;
  frequency: Frequency;
  day: number;
  language: ReportLanguage;
  emails: string[];
  enabled: boolean;
};

export type ScheduleInput = Omit<Schedule, "id" | "projectId">;

type Row = typeof acsdClientReportSchedule.$inferSelect;

function toSchedule(row: Row): Schedule {
  return {
    id: row.id,
    projectId: row.projectId,
    template: templateId(row.template),
    frequency: row.frequency === "weekly" ? "weekly" : "monthly",
    day: row.day,
    language: row.language === "en" ? "en" : "fr",
    emails: row.emails.split(",").filter(Boolean),
    enabled: row.enabled,
  };
}

export async function listSchedules(projectId: string) {
  const rows = await db
    .select()
    .from(acsdClientReportSchedule)
    .where(eq(acsdClientReportSchedule.projectId, projectId))
    .orderBy(asc(acsdClientReportSchedule.createdAt));
  return rows.map(toSchedule);
}

export async function enabledSchedules() {
  const rows = await db
    .select()
    .from(acsdClientReportSchedule)
    .where(eq(acsdClientReportSchedule.enabled, true));
  return rows.map(toSchedule);
}

const values = (input: ScheduleInput) => ({
  template: input.template,
  frequency: input.frequency,
  day: input.day,
  language: input.language,
  emails: input.emails.join(","),
  enabled: input.enabled,
});

export async function saveSchedule(
  projectId: string,
  id: string | null,
  input: ScheduleInput,
) {
  if (id) {
    await db
      .update(acsdClientReportSchedule)
      .set(values(input))
      .where(
        and(
          eq(acsdClientReportSchedule.id, id),
          eq(acsdClientReportSchedule.projectId, projectId),
        ),
      );
    return id;
  }
  const newId = crypto.randomUUID();
  await db.insert(acsdClientReportSchedule).values({
    id: newId,
    projectId,
    ...values(input),
    createdAt: new Date().toISOString(),
  });
  return newId;
}

export async function deleteSchedule(projectId: string, id: string) {
  await db
    .delete(acsdClientReportSchedule)
    .where(
      and(
        eq(acsdClientReportSchedule.id, id),
        eq(acsdClientReportSchedule.projectId, projectId),
      ),
    );
}
