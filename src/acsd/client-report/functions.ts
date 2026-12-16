// ACSD - server functions for client reports: the logo, the scheduled reports
// (add, change, delete), previews, test e-mails and the history.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { checkedUpload, detectLogo } from "./logo";
import { lastPeriod } from "./period";
import { getSettings, saveSettings } from "./repository";
import {
  buildClientReport,
  buildClientReportPages,
  queueEmail,
  sentReports,
  viewUrl,
} from "./run";
import { deleteSchedule, listSchedules, saveSchedule } from "./schedules";
import { TEMPLATE_IDS } from "./templates";

const projectInput = z.object({ projectId: z.string().min(1) });

const reportInput = projectInput.extend({
  template: z.enum(TEMPLATE_IDS),
  language: z.enum(["fr", "en"]),
  frequency: z.enum(["monthly", "weekly"]),
});

export const getClientReportSettings = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => getSettings(context.projectId));

export const findClientLogo = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => {
    const domain = context.project.domain;
    if (!domain) return { found: false };
    const found = await detectLogo(domain).catch(() => null);
    if (!found) return { found: false };
    await saveSettings(context.projectId, {
      logo: found.logo,
      logoSource: found.source,
    });
    return { found: true };
  });

export const uploadClientLogo = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ dataUri: z.string().max(600_000) }))
  .handler(async ({ data, context }) => {
    const logo = checkedUpload(data.dataUri);
    if (!logo) return { ok: false };
    await saveSettings(context.projectId, { logo, logoSource: "upload" });
    return { ok: true };
  });

export const listClientReportSchedules = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => listSchedules(context.projectId));

export const saveClientReportSchedule = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(
    reportInput
      .extend({
        id: z.string().nullable(),
        day: z.number().int().min(1).max(31),
        emails: z.array(z.email()).min(1).max(10),
        enabled: z.boolean(),
      })
      .refine((value) => value.frequency === "monthly" || value.day <= 7),
  )
  .handler(async ({ data, context }) => ({
    id: await saveSchedule(context.projectId, data.id, {
      template: data.template,
      frequency: data.frequency,
      day: data.day,
      language: data.language,
      emails: data.emails,
      enabled: data.enabled,
    }),
  }));

export const deleteClientReportSchedule = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    await deleteSchedule(context.projectId, data.id);
    return { ok: true };
  });

/** Link to the last period's report (opens in a new tab). */
export const clientReportPreviewUrl = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(reportInput)
  .handler(async ({ data, context }) => ({
    url: await viewUrl(context.projectId, lastPeriod(data.frequency).month, {
      template: data.template,
      language: data.language,
    }),
  }));

export const previewClientReportPages = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(reportInput)
  .handler(async ({ data, context }) => {
    const period = lastPeriod(data.frequency);
    const options = { template: data.template, language: data.language };
    const html = await buildClientReportPages(
      context.projectId,
      period,
      options,
    );
    return {
      html,
      webUrl: html
        ? await viewUrl(context.projectId, period.month, options)
        : null,
    };
  });

/** Sends the last period's e-mail to the signed-in user. */
export const sendTestClientReport = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(reportInput)
  .handler(async ({ data, context }) => {
    const report = await buildClientReport(
      context.projectId,
      lastPeriod(data.frequency),
      { template: data.template, language: data.language },
    );
    if (!report) return { sentTo: null };
    await queueEmail(context.userEmail, report);
    return { sentTo: context.userEmail };
  });

export const listSentClientReports = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => sentReports(context.projectId));
