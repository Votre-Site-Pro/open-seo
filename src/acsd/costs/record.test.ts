import { describe, expect, it, vi } from "vitest";
import { recordProviderCost } from "./record";

const { testDb } = await vi.hoisted(async () => {
  const { createAiVisibilityTestDb } =
    await import("@/server/features/ai-visibility/aiVisibilityTestDb");
  return { testDb: await createAiVisibilityTestDb() };
});
vi.mock("cloudflare:workers", () => ({ env: { DATABASE_PROVIDER: "d1" } }));
vi.mock("@/db", () => ({ db: testDb.db }));

describe("recordProviderCost", () => {
  it("adds up calls and cost per project, month and feature", async () => {
    const customer = { organizationId: "org", projectId: "project" };
    await recordProviderCost(customer, "rank_tracking", 0.0006);
    await recordProviderCost(customer, "rank_tracking", 0.0006);
    await recordProviderCost(customer, "backlinks", 0.02);
    await recordProviderCost(customer, "backlinks", 0); // free calls are not counted

    const { rows } = await testDb.client.execute(
      "SELECT feature, calls, cost_usd FROM acsd_provider_cost ORDER BY feature",
    );
    expect(rows.map((row) => [row.feature, row.calls])).toEqual([
      ["backlinks", 1],
      ["rank_tracking", 2],
    ]);
    expect(Number(rows[1].cost_usd)).toBeCloseTo(0.0012);
  });
});
