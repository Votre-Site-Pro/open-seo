// ACSD - provider-aware barrel for the fork's own tables, like ./schema.ts
// does for upstream's. Types are the SQLite definitions.
import { getDatabaseProvider } from "./provider";
import { acsdSqliteLeadTables } from "./acsd-leads.schema";
import { acsdPgLeadTables } from "./pg/acsd-leads.schema";
import { acsdSqliteMonitorTables } from "./acsd-monitor.schema";
import { acsdPgMonitorTables } from "./pg/acsd-monitor.schema";
import { acsdSqliteCostTables } from "./acsd-costs.schema";
import { acsdPgCostTables } from "./pg/acsd-costs.schema";

const sqliteTables = {
  ...acsdSqliteLeadTables,
  ...acsdSqliteMonitorTables,
  ...acsdSqliteCostTables,
};
const pgTables = {
  ...acsdPgLeadTables,
  ...acsdPgMonitorTables,
  ...acsdPgCostTables,
};

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the twin files share table and column names
const tables = (getDatabaseProvider() === "postgres"
  ? pgTables
  : sqliteTables) as unknown as typeof sqliteTables;

export const {
  acsdLeadInbox,
  acsdLead,
  acsdMonitorState,
  acsdAlert,
  acsdOutbox,
  acsdProviderCost,
} = tables;
