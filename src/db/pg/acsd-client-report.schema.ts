// ACSD - Postgres twin of ../acsd-client-report.schema.ts.
import { boolean, pgTable, text } from "drizzle-orm/pg-core";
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

export const acsdPgClientReportTables = { acsdClientReport };
