// ACSD - server functions for the Client report page.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { TEMPLATE_IDS } from "./templates";
import { checkedUpload, detectLogo } from "./logo";
import { getSettings, saveSettings } from "./repository";
import {
  buildClientReport,
  buildClientReportPages,
  lastMonth,
  queueEmail,
  sentReports,
  viewUrl,
} from "./run";

const projectInput = z.object({ projectId: z.string().min(1) });

export const getClientReportSettings = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => getSettings(context.projectId));

export const saveClientReportSettings = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(
    projectInput.extend({
      enabled: z.boolean(),
      emails: z.array(z.email()).max(10),
      language: z.enum(["fr", "en"]),
      contents: z.enum(TEMPLATE_IDS),
    }),
  )
  .handler(async ({ data, context }) =>
    saveSettings(context.projectId, {
      enabled: data.enabled,
      contents: data.contents,
      emails: data.emails,
      language: data.language,
    }),
  );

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

export const previewClientReport = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ send: z.boolean() }))
  .handler(async ({ data, context }) => {
    const report = await buildClientReport(context.projectId, lastMonth());
    if (!report) return { html: null, sentTo: null, webUrl: null };
    if (data.send) await queueEmail(context.userEmail, report);
    return {
      html: report.html,
      sentTo: data.send ? context.userEmail : null,
      webUrl: await viewUrl(context.projectId, lastMonth().month),
    };
  });

export const previewClientReportPages = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ contents: z.enum(TEMPLATE_IDS) }))
  .handler(async ({ data, context }) => {
    const month = lastMonth();
    const html = await buildClientReportPages(context.projectId, month, {
      contents: data.contents,
    });
    return {
      html,
      webUrl: html
        ? await viewUrl(context.projectId, month.month, data.contents)
        : null,
    };
  });

export const listSentClientReports = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(async ({ context }) => sentReports(context.projectId));

/** Link to last month's report for one template (opens in a new tab). */
export const clientReportPreviewUrl = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ contents: z.enum(TEMPLATE_IDS) }))
  .handler(async ({ data, context }) => ({
    url: await viewUrl(context.projectId, lastMonth().month, data.contents),
  }));
