import { describe, expect, it } from "vitest";
import { previousMonth, reportMonthToSend } from "./month";

describe("client report month", () => {
  it("covers the whole previous month, compared with the one before", () => {
    expect(previousMonth(new Date("2027-01-03T06:00:00Z"))).toEqual({
      month: "2026-12",
      range: { startDate: "2026-12-01", endDate: "2026-12-31" },
      previousRange: { startDate: "2026-11-01", endDate: "2026-11-30" },
    });
  });

  it("sends only on the 3rd, from 06:00 UTC for twelve hours", () => {
    expect(reportMonthToSend(new Date("2027-03-03T05:59:00Z"))).toBeNull();
    expect(reportMonthToSend(new Date("2027-03-03T06:00:00Z"))?.month).toBe(
      "2027-02",
    );
    expect(reportMonthToSend(new Date("2027-03-03T18:00:00Z"))).toBeNull();
  });
});
