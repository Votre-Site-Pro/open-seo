// ACSD - Postgres twins of ../acsd-leads.schema.ts.
import { index, pgTable, text } from "drizzle-orm/pg-core";
import { projects } from "./app.schema";

const acsdLeadInbox = pgTable("acsd_lead_inbox", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  createdAt: text("created_at").notNull(),
});

const acsdLead = pgTable(
  "acsd_lead",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    formName: text("form_name"),
    pageUrl: text("page_url"),
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    message: text("message"),
    fields: text("fields").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("acsd_lead_project_created_idx").on(table.projectId, table.createdAt),
  ],
);

export const acsdPgLeadTables = { acsdLeadInbox, acsdLead };
