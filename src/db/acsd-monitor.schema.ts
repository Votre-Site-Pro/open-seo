// ACSD - site alerts (src/acsd/monitor). The mailer container emails each
// alert and opens an Asana task for it.
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";

// Small key/value memory for the checks (consecutive failures, last run seen).
const acsdMonitorState = sqliteTable("acsd_monitor_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

const acsdAlert = sqliteTable(
  "acsd_alert",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("acsd_alert_created_idx").on(table.createdAt)],
);

export const acsdSqliteMonitorTables = { acsdMonitorState, acsdAlert };
