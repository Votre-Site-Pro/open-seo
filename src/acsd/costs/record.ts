// ACSD - remember what each DataForSEO call cost, per project and month, so
// pricing can cover each client's tracking. Self-hosted only (hosted bills
// credits through Autumn instead). Never throws into the caller.
import { sql } from "drizzle-orm";
import { DataforseoChargedTaskError } from "@/server/lib/dataforseo/envelope";

export async function recordProviderCost(
  customer: { organizationId: string; projectId?: string },
  feature: string,
  costUsd: number,
) {
  if (!(costUsd > 0)) return;
  try {
    // Loaded lazily so importing the DataForSEO client never opens the db.
    const { db } = await import("@/db");
    const { acsdProviderCost } = await import("@/db/acsd.schema");
    await db
      .insert(acsdProviderCost)
      .values({
        month: new Date().toISOString().slice(0, 7),
        organizationId: customer.organizationId,
        projectId: customer.projectId ?? "",
        feature,
        calls: 1,
        costUsd,
      })
      .onConflictDoUpdate({
        target: [
          acsdProviderCost.month,
          acsdProviderCost.organizationId,
          acsdProviderCost.projectId,
          acsdProviderCost.feature,
        ],
        set: {
          calls: sql`${acsdProviderCost.calls} + 1`,
          costUsd: sql`${acsdProviderCost.costUsd} + ${costUsd}`,
        },
      });
  } catch (error) {
    console.error("[acsd-costs] could not record a DataForSEO cost:", error);
  }
}

// ACSD - run one metered DataForSEO call and record what it cost, also when
// the task failed but was still charged.
async function withProviderCost<T>(
  customer: Parameters<typeof recordProviderCost>[0],
  feature: string,
  execute: () => Promise<{ data: T; billing: { costUsd: number } }>,
): Promise<T> {
  try {
    const result = await execute();
    await recordProviderCost(customer, feature, result.billing.costUsd);
    return result.data;
  } catch (error) {
    if (error instanceof DataforseoChargedTaskError) {
      await recordProviderCost(customer, feature, error.billing.costUsd);
    }
    throw error;
  }
}

export function settleWithCost<T>(
  customer: Parameters<typeof recordProviderCost>[0],
  feature: string,
  executes: Array<() => Promise<{ data: T; billing: { costUsd: number } }>>,
) {
  return Promise.allSettled(
    executes.map((execute) => withProviderCost(customer, feature, execute)),
  );
}
