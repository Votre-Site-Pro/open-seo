// ACSD - Postgres twin of ../acsd-client-report.schema.ts.
import { boolean, index, integer, pgTable, text } from "drizzle-orm/pg-core";
import { projects } from "./app.schema";

const acsdClientReport = pgTable("acsd_client_report", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  emails: text("emails").notNull().default(""),
  language: text("language").notNull().default("fr"),
  contents: text("contents").notNull().default("both"),
  logo: text("logo"),
  logoSource: text("logo_source"),
  updatedAt: text("updated_at").notNull(),
});

const acsdClientReportSchedule = pgTable(
  "acsd_client_report_schedule",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    template: text("template").notNull(),
    frequency: text("frequency").notNull(),
    day: integer("day").notNull(),
    language: text("language").notNull().default("fr"),
    emails: text("emails").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("acsd_client_report_schedule_project_idx").on(table.projectId),
  ],
);

export const acsdPgClientReportTables = {
  acsdClientReport,
  acsdClientReportSchedule,
};
