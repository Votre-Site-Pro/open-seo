// ACSD - DataForSEO spend per project and month (src/acsd/costs).
import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

const acsdProviderCost = sqliteTable(
  "acsd_provider_cost",
  {
    month: text("month").notNull(), // YYYY-MM (UTC)
    organizationId: text("organization_id").notNull(),
    // "" when a call has no project (organization-wide research).
    projectId: text("project_id").notNull(),
    feature: text("feature").notNull(),
    calls: integer("calls").notNull(),
    costUsd: real("cost_usd").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.month,
        table.organizationId,
        table.projectId,
        table.feature,
      ],
    }),
  ],
);

export const acsdSqliteCostTables = { acsdProviderCost };
