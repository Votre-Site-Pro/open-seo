// ACSD - monthly client report settings per project (src/acsd/client-report).
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";

const acsdClientReport = sqliteTable("acsd_client_report", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  // Comma-separated client addresses.
  emails: text("emails").notNull().default(""),
  language: text("language").notNull().default("fr"),
  // The client's logo as a data: URI (reports are sandboxed, so no remote images).
  // traffic | rankings | both: which pages the report has.
  contents: text("contents").notNull().default("both"),
  logo: text("logo"),
  logoSource: text("logo_source"),
  updatedAt: text("updated_at").notNull(),
});

// One row per scheduled report: a template sent weekly or monthly.
const acsdClientReportSchedule = sqliteTable(
  "acsd_client_report_schedule",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    template: text("template").notNull(),
    // weekly: day 1 (Monday) to 7; monthly: day 1 to 31.
    frequency: text("frequency").notNull(),
    day: integer("day").notNull(),
    language: text("language").notNull().default("fr"),
    // Comma-separated client addresses.
    emails: text("emails").notNull(),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("acsd_client_report_schedule_project_idx").on(table.projectId),
  ],
);

export const acsdSqliteClientReportTables = {
  acsdClientReport,
  acsdClientReportSchedule,
};
