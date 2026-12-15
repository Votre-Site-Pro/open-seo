// ACSD - monthly client report settings per project (src/acsd/client-report).
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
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

export const acsdSqliteClientReportTables = { acsdClientReport };
