// ACSD - server functions for the Leads page.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  deleteLead,
  getOrCreateInboxToken,
  listLeads,
  replaceInboxToken,
} from "./repository";

const projectInput = z.object({ projectId: z.string().min(1) });

export const getLeadsPage = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => ({
    token: await getOrCreateInboxToken(context.projectId),
    leads: await listLeads(context.projectId, 500),
  }));

export const regenerateLeadsToken = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => ({
    token: await replaceInboxToken(context.projectId),
  }));

export const removeLead = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ leadId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    await deleteLead(context.projectId, data.leadId);
    return { ok: true };
  });
