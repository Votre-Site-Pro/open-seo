import { describe, expect, it } from "vitest";
import { weeklyEmailWeek } from "./week";

describe("weeklyEmailWeek", () => {
  it("sends on Monday morning with the week ending three days earlier", () => {
    const week = weeklyEmailWeek(new Date("2026-12-14T06:05:00Z"));
    expect(week?.weekStart).toBe("2026-12-14");
    expect(week?.range.endDate).toBe("2026-12-11");
  });

  it("does nothing before 06:00 UTC on Monday or on other days", () => {
    expect(weeklyEmailWeek(new Date("2026-12-14T05:59:00Z"))).toBeNull();
    expect(weeklyEmailWeek(new Date("2026-12-15T07:00:00Z"))).toBeNull();
  });
});
