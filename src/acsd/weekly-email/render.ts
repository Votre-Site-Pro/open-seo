// ACSD - the weekly e-mail in Votre Site Pro colours, French. Table layout and
// inline styles so it holds up in Gmail and Outlook.
import type { ProjectWeek } from "./content";
import type { WeeklyEmailWeek } from "./week";

const TEAL = "#214040";
const ORANGE = "#F26A2E";
const MINT = "#EEF6F5";
const GREEN = "#1f7a45";
const RED = "#c0392b";
const GREY = "#5f6b6b";

const integer = new Intl.NumberFormat("fr-BE");
const day = new Intl.DateTimeFormat("fr-BE", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function weekLabel(week: WeeklyEmailWeek) {
  const { startDate, endDate } = week.range;
  return `${day.format(Date.parse(startDate))} – ${day.format(Date.parse(endDate))}`;
}

type Delta = { text: string; good: boolean | null };

function percentDelta(now: number, before: number): Delta {
  if (before === 0) return { text: now > 0 ? "nouveau" : "=", good: null };
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return { text: "=", good: null };
  return {
    text: `${change > 0 ? "+" : "−"}${Math.abs(change)} %`,
    good: change > 0,
  };
}

function pointDelta(now: number, before: number): Delta {
  const change = Math.round((now - before) * 1000) / 10;
  if (change === 0) return { text: "=", good: null };
  return {
    text: `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1).replace(".", ",")} pt`,
    good: change > 0,
  };
}

// A lower position is better.
function positionDelta(now: number, before: number): Delta {
  if (before === 0) return { text: "nouveau", good: null };
  const change = Math.round((before - now) * 10) / 10;
  if (change === 0) return { text: "=", good: null };
  return {
    text: `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1).replace(".", ",")}`,
    good: change > 0,
  };
}

function deltaHtml(delta: Delta) {
  const color = delta.good === null ? GREY : delta.good ? GREEN : RED;
  return `<span style="color:${color};font-size:12px;font-weight:700">${escapeHtml(delta.text)}</span>`;
}

function metric(label: string, value: string, delta: Delta) {
  return `<td style="padding:10px 8px;background:${MINT};border-radius:8px" width="25%">
<div style="font-size:11px;color:${GREY}">${label}</div>
<div style="font-size:20px;font-weight:700;color:${TEAL}">${escapeHtml(value)}</div>
${deltaHtml(delta)}</td>`;
}

function projectBlock(project: ProjectWeek, baseUrl: string) {
  const link = `${baseUrl}/p/${project.projectId}/search-performance?range=last_7_days`;
  const movers = project.movers.length
    ? project.movers
        .map(
          (mover) =>
            `<tr><td style="padding:3px 0;font-size:13px;color:${TEAL}">${escapeHtml(mover.query)}</td><td align="right" style="padding:3px 0;font-size:13px;font-weight:700;color:${mover.change >= 0 ? GREEN : RED}">${mover.change >= 0 ? "+" : "−"}${integer.format(Math.abs(mover.change))} clics</td></tr>`,
        )
        .join("")
    : `<tr><td style="font-size:13px;color:${GREY}">Pas de grand changement cette semaine.</td></tr>`;
  const extras = [
    project.leads === 0
      ? null
      : `${integer.format(project.leads)} demande${project.leads === 1 ? "" : "s"} reçue${project.leads === 1 ? "" : "s"}`,
    project.healthScore === null
      ? null
      : `score de santé ${project.healthScore}/100`,
  ]
    .filter(Boolean)
    .join(" · ");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px">
<tr><td style="padding-bottom:6px">
<div style="font-size:17px;font-weight:700;color:${TEAL}">${escapeHtml(project.name)}</div>
<div style="font-size:12px;color:${GREY}">${escapeHtml(project.domain)} · ${escapeHtml(extras)}</div>
</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="4"><tr>
${metric("Clics", integer.format(project.clicks), percentDelta(project.clicks, project.clicksPrev))}
${metric("Impressions", integer.format(project.impressions), percentDelta(project.impressions, project.impressionsPrev))}
${metric("CTR", `${(project.ctr * 100).toFixed(1).replace(".", ",")} %`, pointDelta(project.ctr, project.ctrPrev))}
${metric("Position", project.position.toFixed(1).replace(".", ","), positionDelta(project.position, project.positionPrev))}
</tr></table></td></tr>
<tr><td style="padding-top:8px">
<div style="font-size:11px;letter-spacing:.12em;font-weight:700;color:${ORANGE}">REQUÊTES QUI ONT BOUGÉ</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${movers}</table>
<a href="${escapeHtml(link)}" style="font-size:13px;color:${TEAL}">Voir le détail →</a>
</td></tr></table>`;
}

export function renderWeeklyEmail(input: {
  week: WeeklyEmailWeek;
  projects: ProjectWeek[];
  baseUrl: string;
}) {
  const label = weekLabel(input.week);
  const subject = `Votre semaine SEO · ${label}`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap" rel="stylesheet"></head><body style="margin:0;background:#f4f6f6;font-family:Montserrat,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:${TEAL};padding:24px 28px;color:#fff">
<img src="${escapeHtml(input.baseUrl)}/vsp-email-logo.png" width="176" height="50" alt="Votre Site Pro" style="display:block;border:0;font-size:18px;font-weight:700;color:#fff">
<div style="font-size:11px;letter-spacing:.14em;font-weight:700;color:${ORANGE};margin-top:18px">RÉSUMÉ HEBDOMADAIRE</div>
<div style="font-size:24px;font-weight:700;margin-top:4px">Votre semaine sur Google</div>
<div style="font-size:13px;color:#cfe0de;margin-top:4px">${escapeHtml(label)}, comparé aux 7 jours précédents</div>
</td></tr>
<tr><td style="padding:24px 28px 4px">
${input.projects.map((project) => projectBlock(project, input.baseUrl)).join("")}
</td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid #e3ecea;font-size:12px;color:${GREY}">
Données Google Search Console. Les 2–3 derniers jours ne sont pas encore complets chez Google.<br>
<a href="${escapeHtml(input.baseUrl)}" style="color:${TEAL}">Ouvrir l'outil SEO</a> · Votre Site Pro · votresitepro.be
</td></tr></table></td></tr></table></body></html>`;

  const text = [
    `Votre semaine sur Google (${label}), comparé aux 7 jours précédents.`,
    "",
    ...input.projects.flatMap((project) => [
      `${project.name} (${project.domain})`,
      `Clics ${integer.format(project.clicks)} (${percentDelta(project.clicks, project.clicksPrev).text}) · Impressions ${integer.format(project.impressions)} (${percentDelta(project.impressions, project.impressionsPrev).text}) · Position ${project.position.toFixed(1)}`,
      ...project.movers.map(
        (mover) =>
          `  ${mover.query}: ${mover.change >= 0 ? "+" : "-"}${Math.abs(mover.change)} clics`,
      ),
      "",
    ]),
    `Ouvrir l'outil SEO : ${input.baseUrl}`,
    "Votre Site Pro",
  ].join("\n");

  return { subject, html, text };
}
