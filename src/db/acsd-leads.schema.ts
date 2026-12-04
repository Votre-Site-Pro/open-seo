// ACSD - form leads sent to OpenSEO by the clients' websites (src/acsd/leads).
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";

// One private webhook token per project.
const acsdLeadInbox = sqliteTable("acsd_lead_inbox", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  createdAt: text("created_at").notNull(),
});

const acsdLead = sqliteTable(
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
    // Every submitted field as JSON [label, value] pairs, as the form sent it.
    fields: text("fields").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("acsd_lead_project_created_idx").on(table.projectId, table.createdAt),
  ],
);

export const acsdSqliteLeadTables = { acsdLeadInbox, acsdLead };
