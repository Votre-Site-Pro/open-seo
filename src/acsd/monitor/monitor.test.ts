import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkAudits, checkRankDrops } from "./nightly";
import { checkUptime } from "./uptime";

const { testDb } = await vi.hoisted(async () => {
  const { createAiVisibilityTestDb } =
    await import("@/server/features/ai-visibility/aiVisibilityTestDb");
  return { testDb: await createAiVisibilityTestDb() };
});
vi.mock("cloudflare:workers", () => ({ env: { DATABASE_PROVIDER: "d1" } }));
vi.mock("@/db", () => ({ db: testDb.db }));

const project = {
  id: "project",
  name: "OpenSEO",
  domain: "openseo.so",
};

async function alerts() {
  const result = await testDb.client.execute(
    "SELECT kind, title, body FROM acsd_alert ORDER BY created_at",
  );
  return result.rows;
}

beforeEach(async () => {
  await testDb.seedProject();
  await testDb.client.executeMultiple(
    "DELETE FROM acsd_alert; DELETE FROM acsd_monitor_state;",
  );
});

describe("ACSD monitor", () => {
  it("alerts on keywords that fell out of the top 20", async () => {
    await testDb.client.executeMultiple(`
      INSERT INTO rank_tracking_configs (id, project_id, domain, serp_depth)
        VALUES ('config', 'project', 'openseo.so', 100);
      INSERT INTO rank_check_runs (id, config_id, project_id, status, started_at)
        VALUES ('old', 'config', 'project', 'completed', '2026-11-01'),
               ('new', 'config', 'project', 'completed', '2026-12-01');
      INSERT INTO rank_snapshots (run_id, tracking_keyword_id, keyword, device, position)
        VALUES ('old', 'k1', 'seo tool', 'mobile', 3),
               ('new', 'k1', 'seo tool', 'mobile', 11),
               ('old', 'k2', 'rank tracker', 'mobile', 8),
               ('new', 'k2', 'rank tracker', 'mobile', 9),
               ('old', 'k3', 'audit', 'mobile', 15),
               ('new', 'k3', 'audit', 'mobile', NULL);
    `);

    await checkRankDrops(project);
    await checkRankDrops(project); // same run again: no second alert

    const rows = await alerts();
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe(
      "Positions en baisse : openseo.so (2 mots-clés)",
    );
    expect(rows[0].body).toContain("seo tool (mobile): 3 → 11");
    expect(rows[0].body).toContain("audit (mobile): 15 → not found");
    expect(rows[0].body).not.toContain("rank tracker");
  });

  it("alerts when a new audit has more critical errors", async () => {
    await testDb.client.executeMultiple(`
      INSERT INTO audits (id, project_id, started_by_user_id, start_url, status, started_at)
        VALUES ('a1', 'project', 'u', 'https://openseo.so', 'completed', '2026-11-01'),
               ('a2', 'project', 'u', 'https://openseo.so', 'completed', '2026-12-01');
      INSERT INTO audit_issues (id, audit_id, page_url, issue_type, severity)
        VALUES ('i1', 'a1', '/a', 'broken-page', 'critical'),
               ('i2', 'a2', '/a', 'broken-page', 'critical'),
               ('i3', 'a2', '/b', 'broken-page', 'critical'),
               ('i4', 'a2', '/c', 'missing-title', 'warning');
    `);

    await checkAudits(project);

    const rows = await alerts();
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toContain("broken page: 1 → 2");
    expect(rows[0].body).not.toContain("missing title");
  });

  it("alerts once after two failed checks, then once when the site is back", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("timeout"))
      .mockRejectedValueOnce(new Error("timeout"))
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(new Response("ok"));

    for (let i = 0; i < 4; i++) await checkUptime([project]);

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect((await alerts()).map((row) => row.kind)).toEqual(["down", "up"]);
    fetchMock.mockRestore();
  });
});
