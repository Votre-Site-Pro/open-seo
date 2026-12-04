// ACSD - Postgres twins of ../acsd-monitor.schema.ts.
import { index, pgTable, text } from "drizzle-orm/pg-core";
import { projects } from "./app.schema";

const acsdMonitorState = pgTable("acsd_monitor_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

const acsdAlert = pgTable(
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

// Emails the app wants sent (password resets); the mailer sends each once.
const acsdOutbox = pgTable("acsd_outbox", {
  id: text("id").primaryKey(),
  toEmail: text("to_email").notNull(),
  subject: text("subject").notNull(),
  text: text("text").notNull(),
  html: text("html").notNull(),
  createdAt: text("created_at").notNull(),
});

export const acsdPgMonitorTables = {
  acsdMonitorState,
  acsdAlert,
  acsdOutbox,
};
