// ACSD - server function for the health score panel.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { getAuditHealth } from "./service";

export const getAcsdAuditHealth = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(
    z.object({ projectId: z.string().min(1), auditId: z.string().min(1) }),
  )
  .handler(async ({ data, context }) =>
    getAuditHealth(data.auditId, context.projectId),
  );
