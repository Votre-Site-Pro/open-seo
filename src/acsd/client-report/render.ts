// ACSD - the monthly client report: one HTML used as the e-mail and as the web
// page the client can save as PDF. Table layout and inline styles so it holds
// up in Gmail and Outlook. French by default, English per project.
import type { ProjectMonth, TopRow } from "./content";
import type { ReportMonth } from "./month";

export type ReportLanguage = "fr" | "en";

const TEAL = "#214040";
const ORANGE = "#F26A2E";
const MINT = "#EEF6F5";
const LINE = "#e3ecea";
const GREEN = "#1f7a45";
const RED = "#c0392b";
const GREY = "#5f6b6b";
const FONT = "Montserrat,Helvetica,Arial,sans-serif";

export const CLIENT_SPACE_URL = "https://espace.votresitepro.be";

const TEXT = {
  fr: {
    locale: "fr-BE",
    kicker: "RAPPORT SEO MENSUEL",
    subject: (month: string, domain: string) =>
      `Votre rapport SEO de ${month} · ${domain}`,
    intro: (month: string) =>
      `Voici comment votre site s'est comporté sur Google en ${month}, comparé au mois précédent.`,
    clicks: "Visites depuis Google",
    impressions: "Apparitions dans Google",
    position: "Position moyenne",
    leads: "Demandes reçues",
    perDay: "Visites depuis Google, jour par jour",
    pages: "Pages les plus visitées",
    queries: "Recherches qui vous amènent",
    health: "Santé technique du site",
    healthNote: "Score de notre dernier audit technique, sur 100.",
    visits: "visites",
    new: "nouveau",
    space: "Accéder à votre espace",
    spaceNote:
      "Retrouvez vos rapports, factures et demandes dans votre espace client.",
    pdf: "Télécharger en PDF",
    by: "Rapport préparé par",
    questions:
      "Une question sur ce rapport ? Répondez simplement à cet e-mail.",
    homepage: "Page d'accueil",
  },
  en: {
    locale: "en-GB",
    kicker: "MONTHLY SEO REPORT",
    subject: (month: string, domain: string) =>
      `Your SEO report for ${month} · ${domain}`,
    intro: (month: string) =>
      `Here is how your website did on Google in ${month}, compared with the month before.`,
    clicks: "Visits from Google",
    impressions: "Times seen on Google",
    position: "Average position",
    leads: "Enquiries received",
    perDay: "Visits from Google, day by day",
    pages: "Most visited pages",
    queries: "Searches that bring visitors",
    health: "Technical health of the site",
    healthNote: "Score from our latest technical audit, out of 100.",
    visits: "visits",
    new: "new",
    space: "Go to your client area",
    spaceNote: "Find your reports, invoices and requests in your client area.",
    pdf: "Download as PDF",
    by: "Report prepared by",
    questions: "A question about this report? Just reply to this e-mail.",
    homepage: "Home page",
  },
} as const;

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function monthLabel(month: ReportMonth, language: ReportLanguage) {
  return new Intl.DateTimeFormat(TEXT[language].locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.parse(month.range.startDate));
}

type Delta = { text: string; good: boolean | null };

function percentDelta(
  now: number,
  before: number,
  language: ReportLanguage,
): Delta {
  if (before === 0)
    return { text: now > 0 ? TEXT[language].new : "=", good: null };
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return { text: "=", good: null };
  return {
    text: `${change > 0 ? "+" : "−"}${Math.abs(change)}${language === "fr" ? " %" : "%"}`,
    good: change > 0,
  };
}

// A lower position is better.
function positionDelta(now: number, before: number, decimal: string): Delta {
  if (before === 0) return { text: "", good: null };
  const change = Math.round((before - now) * 10) / 10;
  if (change === 0) return { text: "=", good: null };
  return {
    text: `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1).replace(".", decimal)}`,
    good: change > 0,
  };
}

function deltaHtml(delta: Delta) {
  if (!delta.text) return "";
  const color = delta.good === null ? GREY : delta.good ? GREEN : RED;
  const arrow = delta.good === null ? "" : delta.good ? "▲ " : "▼ ";
  return `<span style="color:${color};font-size:12px;font-weight:700">${arrow}${escapeHtml(delta.text)}</span>`;
}

function metric(label: string, value: string, delta: Delta) {
  return `<td width="25%" valign="top" style="padding:14px 12px;background:${MINT};border-radius:10px">
<div style="font-size:11px;line-height:1.3;color:${GREY};min-height:28px">${escapeHtml(label)}</div>
<div style="font-size:24px;font-weight:700;color:${TEAL};margin:4px 0 2px">${escapeHtml(value)}</div>
${deltaHtml(delta)}</td>`;
}

function sectionTitle(text: string) {
  return `<div style="font-size:11px;letter-spacing:.14em;font-weight:700;color:${ORANGE};margin:0 0 10px">${escapeHtml(text.toUpperCase())}</div>`;
}

// Clicks per day as table cells, so it draws in every mail client.
function dayBars(days: ProjectMonth["days"]) {
  const max = Math.max(1, ...days.map((day) => day.clicks));
  const cells = days
    .map((day) => {
      const height = Math.max(2, Math.round((day.clicks / max) * 90));
      return `<td valign="bottom" style="padding:0 1px"><div title="${day.date}: ${day.clicks}" style="height:${height}px;background:${TEAL};border-radius:2px 2px 0 0;font-size:0;line-height:0">&nbsp;</div></td>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="height:92px;border-bottom:1px solid ${LINE}"><tr>${cells}</tr></table>`;
}

function pagePath(url: string, homepage: string) {
  try {
    const path = decodeURI(new URL(url).pathname);
    return path === "/" ? homepage : path;
  } catch {
    return url;
  }
}

function topTable(
  rows: TopRow[],
  label: (row: TopRow) => string,
  language: ReportLanguage,
  integer: Intl.NumberFormat,
) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows
    .map(
      (row) => `<tr>
<td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:13px;color:${TEAL};word-break:break-all">${escapeHtml(label(row))}</td>
<td align="right" style="padding:8px 0 8px 12px;border-bottom:1px solid ${LINE};font-size:13px;font-weight:700;color:${TEAL};white-space:nowrap">${integer.format(row.clicks)} ${TEXT[language].visits}</td>
<td align="right" width="70" style="padding:8px 0 8px 8px;border-bottom:1px solid ${LINE};white-space:nowrap">${deltaHtml(percentDelta(row.clicks, row.prevClicks, language))}</td>
</tr>`,
    )
    .join("")}</table>`;
}

export function renderClientReport(input: {
  month: ReportMonth;
  data: ProjectMonth;
  language: ReportLanguage;
  baseUrl: string;
  /** Absolute URL of the client's logo, or null. */
  clientLogoUrl: string | null;
  clientName: string;
  /** The web version (with the PDF button); omitted inside that page. */
  webUrl: string | null;
}) {
  const { data, language } = input;
  const t = TEXT[language];
  const integer = new Intl.NumberFormat(t.locale);
  const decimal = language === "fr" ? "," : ".";
  const month = monthLabel(input.month, language);
  const subject = t.subject(month, data.domain);

  const clientLogo = input.clientLogoUrl
    ? `<img src="${escapeHtml(input.clientLogoUrl)}" alt="${escapeHtml(input.clientName)}" style="display:block;max-height:64px;max-width:240px;height:auto;width:auto;border:0">`
    : `<div style="font-size:22px;font-weight:700;color:${TEAL}">${escapeHtml(input.clientName)}</div>`;

  const metrics = [
    metric(
      t.clicks,
      integer.format(data.clicks),
      percentDelta(data.clicks, data.clicksPrev, language),
    ),
    metric(
      t.impressions,
      integer.format(data.impressions),
      percentDelta(data.impressions, data.impressionsPrev, language),
    ),
    metric(
      t.position,
      data.position.toFixed(1).replace(".", decimal),
      positionDelta(data.position, data.positionPrev, decimal),
    ),
    data.leads || data.leadsPrev
      ? metric(
          t.leads,
          integer.format(data.leads),
          percentDelta(data.leads, data.leadsPrev, language),
        )
      : null,
  ].filter(Boolean);

  const health =
    data.healthScore === null
      ? ""
      : `<tr><td style="padding:8px 32px 24px">
${sectionTitle(t.health)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${MINT};border-radius:10px"><tr>
<td width="90" style="padding:16px 0 16px 18px;font-size:30px;font-weight:700;color:${data.healthScore >= 80 ? GREEN : data.healthScore >= 50 ? ORANGE : RED}">${data.healthScore}</td>
<td style="padding:16px 18px 16px 0;font-size:13px;color:${TEAL}">${escapeHtml(t.healthNote)}</td>
</tr></table></td></tr>`;

  const pdfLink = input.webUrl
    ? `<a href="${escapeHtml(input.webUrl)}" style="font-size:13px;color:${TEAL};margin-left:16px">${escapeHtml(t.pdf)}</a>`
    : "";

  const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap" rel="stylesheet"></head>
<body style="margin:0;background:#f4f6f6;font-family:${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="height:6px;background:${ORANGE};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:28px 32px 22px;border-bottom:1px solid ${LINE}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="middle">${clientLogo}</td>
<td valign="middle" align="right" style="font-size:10px;color:${GREY};white-space:nowrap">${escapeHtml(t.by)}<br><img src="${input.baseUrl}/vsp-logo-teal.png" width="123" height="35" alt="Votre Site Pro" style="display:inline-block;border:0;margin-top:4px"></td>
</tr></table></td></tr>
<tr><td style="padding:28px 32px 8px;background:${TEAL}">
<div style="font-size:11px;letter-spacing:.16em;font-weight:700;color:${ORANGE}">${escapeHtml(t.kicker)}</div>
<div style="font-size:28px;font-weight:700;color:#fff;margin-top:6px;text-transform:capitalize">${escapeHtml(month)}</div>
<div style="font-size:14px;color:#cfe0dd;margin-top:4px">${escapeHtml(data.domain)}</div>
</td></tr>
<tr><td style="padding:12px 32px 28px;background:${TEAL};font-size:14px;line-height:1.6;color:#e6efed">${escapeHtml(t.intro(month))}</td></tr>
<tr><td style="padding:24px 26px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="6"><tr>${metrics.join("")}</tr></table></td></tr>
<tr><td style="padding:16px 32px 24px">${sectionTitle(t.perDay)}${dayBars(data.days)}</td></tr>
${data.pages.length ? `<tr><td style="padding:8px 32px 24px">${sectionTitle(t.pages)}${topTable(data.pages, (row) => pagePath(row.key, t.homepage), language, integer)}</td></tr>` : ""}
${data.queries.length ? `<tr><td style="padding:8px 32px 24px">${sectionTitle(t.queries)}${topTable(data.queries, (row) => row.key, language, integer)}</td></tr>` : ""}
${health}
<tr><td style="padding:8px 32px 32px">
<div style="font-size:13px;color:${GREY};margin-bottom:14px">${escapeHtml(t.spaceNote)}</div>
<a href="${CLIENT_SPACE_URL}" style="display:inline-block;padding:13px 24px;background:${ORANGE};color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">${escapeHtml(t.space)}</a>${pdfLink}
</td></tr>
<tr><td style="padding:20px 32px 26px;background:${MINT};font-size:12px;line-height:1.6;color:${GREY}">${escapeHtml(t.questions)}<br>Votre Site Pro · <a href="https://votresitepro.be" style="color:${TEAL}">votresitepro.be</a></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    subject,
    "",
    t.intro(month),
    "",
    `${t.clicks}: ${integer.format(data.clicks)}`,
    `${t.impressions}: ${integer.format(data.impressions)}`,
    `${t.position}: ${data.position.toFixed(1).replace(".", decimal)}`,
    data.healthScore === null ? "" : `${t.health}: ${data.healthScore}/100`,
    "",
    `${t.space}: ${CLIENT_SPACE_URL}`,
    input.webUrl ? `${t.pdf}: ${input.webUrl}` : "",
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join("\n");

  return { subject, text, html };
}
