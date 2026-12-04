// ACSD - Postgres twin of ../acsd-costs.schema.ts.
import {
  doublePrecision,
  integer,
  pgTable,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";

const acsdProviderCost = pgTable(
  "acsd_provider_cost",
  {
    month: text("month").notNull(),
    organizationId: text("organization_id").notNull(),
    projectId: text("project_id").notNull(),
    feature: text("feature").notNull(),
    calls: integer("calls").notNull(),
    costUsd: doublePrecision("cost_usd").notNull(),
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

export const acsdPgCostTables = { acsdProviderCost };
