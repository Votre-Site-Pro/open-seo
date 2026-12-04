import { sort } from "remeda";
// ACSD - Settings > DataForSEO costs: spend per project for a month.
import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { acsdProviderCost } from "@/db/acsd.schema";
import { projects } from "@/db/schema";
import { requireAuthenticatedContext } from "@/serverFunctions/middleware";

export const getProviderCosts = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .validator(z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }))
  .handler(async ({ data, context }) => {
    const [rows, projectRows] = await Promise.all([
      db
        .select()
        .from(acsdProviderCost)
        .where(
          and(
            eq(acsdProviderCost.organizationId, context.organizationId),
            eq(acsdProviderCost.month, data.month),
          ),
        ),
      db
        .select({
          id: projects.id,
          name: projects.name,
          domain: projects.domain,
        })
        .from(projects)
        .where(eq(projects.organizationId, context.organizationId)),
    ]);
    const names = new Map(
      projectRows.map((project) => [
        project.id,
        project.domain ? `${project.name} (${project.domain})` : project.name,
      ]),
    );
    const byProject = new Map<
      string,
      {
        name: string;
        calls: number;
        costUsd: number;
        features: Record<string, number>;
      }
    >();
    for (const row of rows) {
      const entry = byProject.get(row.projectId) ?? {
        name:
          names.get(row.projectId) ??
          (row.projectId ? "Deleted project" : "No project"),
        calls: 0,
        costUsd: 0,
        features: {},
      };
      entry.calls += row.calls;
      entry.costUsd += row.costUsd;
      entry.features[row.feature] =
        (entry.features[row.feature] ?? 0) + row.costUsd;
      byProject.set(row.projectId, entry);
    }
    return sort([...byProject.values()], (a, b) => b.costUsd - a.costUsd);
  });
