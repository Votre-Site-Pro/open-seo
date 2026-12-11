import { describe, expect, it } from "vitest";
import { computeHealthScore, type IssueTypeCount } from "./score";

const type = (overrides: Partial<IssueTypeCount>): IssueTypeCount => ({
  issueType: "missing-title",
  severity: "critical",
  rows: 1,
  pages: 1,
  ...overrides,
});

describe("computeHealthScore", () => {
  it("weights errors fully and warnings half, ignores notices", () => {
    const score = computeHealthScore(
      [
        type({ pages: 5 }),
        type({ issueType: "missing-h1", severity: "warning", pages: 10 }),
        type({ issueType: "x", severity: "info", pages: 100 }),
      ],
      100,
    );
    // 1 x 0.05 + 0.5 x 0.10 = 0.10
    expect(score).toBe(90);
  });

  it("caps each issue type and skips crawl-stop notes", () => {
    const score = computeHealthScore(
      [
        type({ pages: 100 }),
        type({
          issueType: "crawl-page-limit",
          severity: "warning",
          pages: 100,
        }),
      ],
      100,
    );
    expect(score).toBe(90);
  });

  it("has no score without crawled pages", () => {
    expect(computeHealthScore([], 0)).toBeNull();
  });
});
