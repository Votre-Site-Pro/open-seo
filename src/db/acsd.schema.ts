// ACSD - provider-aware barrel for the fork's own tables, like ./schema.ts
// does for upstream's. Types are the SQLite definitions.
import { getDatabaseProvider } from "./provider";
import { acsdSqliteLeadTables } from "./acsd-leads.schema";
import { acsdPgLeadTables } from "./pg/acsd-leads.schema";

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the twin files share table and column names
const tables = (getDatabaseProvider() === "postgres"
  ? acsdPgLeadTables
  : acsdSqliteLeadTables) as unknown as typeof acsdSqliteLeadTables;

export const { acsdLeadInbox, acsdLead } = tables;
