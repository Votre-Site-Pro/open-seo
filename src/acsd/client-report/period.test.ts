import { describe, expect, it } from "vitest";
import { duePeriod, periodFromKey } from "./period";

describe("client report period", () => {
  it("monthly on the 31st falls back to the last day of a short month", () => {
    const report = { frequency: "monthly", day: 31 } as const;
    expect(duePeriod(report, new Date("2027-02-27T09:00:00Z"))).toBeNull();
    expect(duePeriod(report, new Date("2027-02-28T09:00:00Z"))).toMatchObject({
      month: "2027-01",
      range: { startDate: "2027-01-01", endDate: "2027-01-31" },
    });
  });

  it("weekly covers 7 complete days ending 3 days before sending", () => {
    // Wednesday 16 Dec 2026, schedule "every Wednesday".
    const period = duePeriod(
      { frequency: "weekly", day: 3 },
      new Date("2026-12-16T06:00:00Z"),
    );
    expect(period).toMatchObject({
      month: "w2026-12-07",
      range: { startDate: "2026-12-07", endDate: "2026-12-13" },
      previousRange: { startDate: "2026-11-30", endDate: "2026-12-06" },
    });
    expect(periodFromKey("w2026-12-07")).toEqual(period);
  });

  it("waits for 06:00 UTC", () => {
    expect(
      duePeriod(
        { frequency: "weekly", day: 3 },
        new Date("2026-12-16T05:59:00Z"),
      ),
    ).toBeNull();
  });
});
