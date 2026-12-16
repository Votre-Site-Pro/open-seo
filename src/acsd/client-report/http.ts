// ACSD - public routes of the client report: the web version a client opens
// from the e-mail (signed link, can be saved as PDF) and the client's logo
// for the e-mail.
import { z } from "zod";
import { decodeLogo } from "./logo";
import { periodFromKey } from "./period";
import { getSettings } from "./repository";
import { buildClientReportPages, viewSignature } from "./run";
import { TEMPLATE_IDS } from "./templates";

const ID = /^[0-9a-f-]{36}$/;

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}

const query = z.object({
  report: z.enum(TEMPLATE_IDS),
  lang: z.enum(["fr", "en"]),
});

export async function handleClientReportView(request: Request) {
  const url = new URL(request.url);
  const [, , , , , projectId, periodKey, signature] = url.pathname.split("/");
  const period = periodFromKey(periodKey ?? "");
  if (!ID.test(projectId ?? "") || !period) return notFound();
  const parsed = query.safeParse({
    report: url.searchParams.get("report"),
    lang: url.searchParams.get("lang"),
  });
  if (!parsed.success) return notFound();
  const options = { template: parsed.data.report, language: parsed.data.lang };
  if (signature !== (await viewSignature(projectId, period.month, options)))
    return notFound();
  const html = await buildClientReportPages(projectId, period, options);
  if (!html) return notFound();
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy":
        "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-hashes' 'sha256-MguIPR6qNR8D3B+eAlK+bIRTZe8t3wkOY4B/56Me9FU='; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

export async function handleClientLogo(pathname: string) {
  const projectId = pathname.split("/")[4] ?? "";
  if (!ID.test(projectId)) return notFound();
  const { logo } = await getSettings(projectId);
  const decoded = logo ? decodeLogo(logo) : null;
  if (!decoded) return notFound();
  return new Response(decoded.bytes, {
    headers: {
      "Content-Type": decoded.type,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      // An uploaded SVG must not run anything on our origin.
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
