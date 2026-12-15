// ACSD - public routes of the client report: the web version a client opens
// from the e-mail (signed link, can be saved as PDF) and the client's logo
// for the e-mail.
import { previousMonth } from "./month";
import { decodeLogo } from "./logo";
import { getSettings } from "./repository";
import { buildClientReport, viewSignature } from "./run";

const ID = /^[0-9a-f-]{36}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}

function monthFor(month: string) {
  const [year, number] = month.split("-").map(Number);
  // previousMonth() of the following month gives this month's ranges.
  return previousMonth(new Date(Date.UTC(year, number, 15)));
}

const PRINT_BAR = (label: string) =>
  `<div class="no-print" style="text-align:center;padding:16px 0 0;font-family:Montserrat,Helvetica,Arial,sans-serif"><button onclick="window.print()" style="padding:10px 20px;border:0;border-radius:8px;background:#214040;color:#fff;font-weight:700;font-size:14px;cursor:pointer">${label}</button></div><style>@media print{.no-print{display:none}body{background:#fff!important}@page{margin:12mm}}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>`;

export async function handleClientReportView(pathname: string) {
  const [, , , , , projectId, month, signature] = pathname.split("/");
  if (!ID.test(projectId ?? "") || !MONTH.test(month ?? "")) return notFound();
  if (signature !== (await viewSignature(projectId, month))) return notFound();
  const settings = await getSettings(projectId);
  const report = await buildClientReport(projectId, monthFor(month), {
    web: true,
  });
  if (!report) return notFound();
  const label =
    settings.language === "en" ? "Download as PDF" : "Télécharger en PDF";
  const html = report.html.replace(
    /<body([^>]*)>/,
    `<body$1>${PRINT_BAR(label)}`,
  );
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
