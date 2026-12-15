/* eslint-disable */
// ACSD - standalone container script, not part of the typed app
// ACSD - OpenSEO mailer (Votre Site Pro):
// 1. emails pending invitation links (self-hosted OpenSEO sends no email);
// 2. emails each site alert (src/acsd/monitor) to ALERT_EMAILS and opens an
//    Asana task for it; a "back up" alert closes the matching "down" task.
// Reads OpenSEO's database read-only; remembers what it sent in /state.
import { DatabaseSync } from "node:sqlite";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import nodemailer from "nodemailer";

const env = process.env;
const BASE_URL = (env.BASE_URL || "https://seo.votresitepro.be").replace(
  /\/$/,
  "",
);
const STATE = "/state/sent.json";
const EVERY_MS = 15_000; // password resets should arrive quickly
const ALERT_EMAILS = (env.ALERT_EMAILS || "")
  .split(",")
  .map((email) => email.trim())
  .filter(Boolean);
const ASANA_TOKEN = env.ASANA_TOKEN || "";
const ASANA_PROJECT_NAME = "Monitor - site alerts";
// Alerts older than this when first seen are skipped (no flood after downtime).
const ALERT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

// ACSD - same mailbox the Votre Site Pro website sends from (WP Mail SMTP).
const SMTP_USER = env.SMTP_USER || "pedro@votresitepro.be";
const transport = env.SMTP_PASS
  ? nodemailer.createTransport({
      host: env.SMTP_HOST || "smtp.hostinger.com",
      port: Number(env.SMTP_PORT || 465),
      secure: Number(env.SMTP_PORT || 465) === 465,
      auth: { user: SMTP_USER, pass: env.SMTP_PASS },
    })
  : null;
const FROM = env.MAIL_FROM || `Votre Site Pro <${SMTP_USER}>`;

// OpenSEO opens a new epoch folder (ltx/e1, e2, …) at each restart; the live
// database is in the newest one.
function dbPath() {
  const dir = readdirSync("/data").find((d) => d.startsWith("__D1Database"));
  if (!dir) return null;
  const epochs = readdirSync(`/data/${dir}/ltx`)
    .filter((name) => /^e\d+$/.test(name))
    .sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)));
  for (const epoch of epochs) {
    const path = `/data/${dir}/ltx/${epoch}/db.sqlite`;
    if (existsSync(path)) return path;
  }
  return null;
}

// State: { [invitationId]: expiresAt, alerts: { [alertId]: true },
//          downTasks: { [projectId]: asanaTaskGid }, asanaProject: gid }
function loadState() {
  try {
    return JSON.parse(readFileSync(STATE, "utf8"));
  } catch {
    return {};
  }
}
function saveState(state) {
  writeFileSync(STATE, JSON.stringify(state));
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function query(sql, ...args) {
  const path = dbPath();
  if (!path || !existsSync(path)) return null;
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db.prepare(sql).all(...args);
  } catch (error) {
    // Table not there yet (older OpenSEO build): nothing to do.
    if (/no such table/.test(error.message)) return [];
    throw error;
  } finally {
    db.close();
  }
}

// ---- Votre Site Pro e-mail layout (same look as the weekly e-mail) --------

const TEAL = "#214040";
const ORANGE = "#F26A2E";
const MINT = "#EEF6F5";

function layout({ kicker, kickerColor = ORANGE, title, bodyHtml, button }) {
  const cta = button
    ? `<tr><td style="padding:4px 28px 28px"><a href="${button.href}" style="display:inline-block;padding:12px 22px;background:${TEAL};color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">${escapeHtml(button.label)}</a></td></tr>`
    : "";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap" rel="stylesheet"></head><body style="margin:0;background:#f4f6f6;font-family:Montserrat,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:${TEAL};padding:24px 28px;color:#fff">
<img src="${BASE_URL}/vsp-email-logo.png" width="176" height="50" alt="Votre Site Pro" style="display:block;border:0;font-size:18px;font-weight:700;color:#fff">
<div style="font-size:11px;letter-spacing:.14em;font-weight:700;color:${kickerColor};margin-top:18px">${escapeHtml(kicker)}</div>
<div style="font-size:22px;font-weight:700;margin-top:4px;line-height:1.3">${escapeHtml(title)}</div>
</td></tr>
<tr><td style="padding:24px 28px 16px;font-size:15px;line-height:1.6;color:${TEAL}">${bodyHtml}</td></tr>
${cta}
<tr><td style="padding:16px 28px 24px;border-top:1px solid #e3ecea;font-size:12px;color:#5f6b6b">Votre Site Pro · <a href="https://votresitepro.be" style="color:${TEAL}">votresitepro.be</a></td></tr>
</table></td></tr></table></body></html>`;
}

function paragraphs(text) {
  return text
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin:0 0 12px">${escapeHtml(block).replaceAll("\n", "<br>")}</p>`,
    )
    .join("");
}

// ---- invitations -----------------------------------------------------------

function inviteBody(link, inviter, expires) {
  const until = new Date(expires).toLocaleDateString("fr-BE");
  const text = `Bonjour,

${inviter} vous invite à rejoindre l'espace SEO de Votre Site Pro.

Créez votre compte avec cette adresse e-mail en ouvrant ce lien :
${link}

Le lien est valable jusqu'au ${until}.

Votre Site Pro`;
  const html = layout({
    kicker: "INVITATION",
    title: "Rejoignez l'espace SEO de Votre Site Pro",
    bodyHtml: `<p style="margin:0 0 12px">Bonjour,</p>
<p style="margin:0 0 12px">${escapeHtml(inviter)} vous invite à rejoindre l'espace <strong>SEO</strong> de Votre Site Pro. Créez votre compte avec cette adresse e-mail.</p>
<p style="margin:0;font-size:13px;color:#5f6b6b">Le lien est valable jusqu'au ${until}. Si le bouton ne fonctionne pas : ${escapeHtml(link)}</p>`,
    button: { label: "Accepter l'invitation", href: link },
  });
  return { text, html };
}

async function sendInvites(state) {
  const rows = query(
    `select i.id, i.email, i.expires_at, coalesce(u.name, u.email, 'Votre Site Pro') as inviter
     from invitation i left join user u on u.id = i.inviter_id
     where i.status = 'pending' and i.expires_at > ?`,
    Date.now(),
  );
  if (!rows) return console.log("db not found");
  for (const row of rows) {
    // "Resend" in OpenSEO refreshes expires_at -> mail again
    if (state[row.id] === row.expires_at || !transport) continue;
    const link = `${BASE_URL}/accept-invitation/${row.id}`;
    const { text, html } = inviteBody(link, row.inviter, row.expires_at);
    try {
      await transport.sendMail({
        from: FROM,
        to: row.email,
        subject: "Invitation à rejoindre l'espace SEO – Votre Site Pro",
        text,
        html,
      });
      state[row.id] = row.expires_at;
      saveState(state);
      console.log(`invite sent to ${row.email}`);
    } catch (error) {
      console.error(`invite failed for ${row.email}: ${error.message}`);
    }
  }
}

// ---- alerts ----------------------------------------------------------------

async function asana(method, path, data) {
  const response = await fetch(`https://app.asana.com/api/1.0${path}`, {
    method,
    headers: {
      authorization: `Bearer ${ASANA_TOKEN}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: data ? JSON.stringify({ data }) : undefined,
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      `Asana ${method} ${path}: ${response.status} ${JSON.stringify(json.errors ?? json)}`,
    );
  return json.data;
}

async function asanaProject(state) {
  if (env.ASANA_PROJECT_GID) return env.ASANA_PROJECT_GID;
  if (state.asanaProject) return state.asanaProject;
  const me = await asana("GET", "/users/me");
  const workspace = me.workspaces[0].gid;
  const projects = await asana(
    "GET",
    `/projects?workspace=${workspace}&archived=false&limit=100`,
  );
  let project = projects.find((p) => p.name === ASANA_PROJECT_NAME);
  if (!project) {
    const data = { name: ASANA_PROJECT_NAME, workspace, default_view: "list" };
    try {
      project = await asana("POST", "/projects", data);
    } catch {
      // Organization workspaces need a team.
      const teams = await asana(
        "GET",
        `/users/me/teams?workspace=${workspace}&limit=1`,
      );
      project = await asana("POST", "/projects", {
        ...data,
        team: teams[0]?.gid,
      });
    }
    console.log(`asana project created: ${project.gid}`);
  }
  state.asanaProject = project.gid;
  saveState(state);
  return project.gid;
}

const KIND_LABEL = {
  down: "Site down",
  up: "Site back up",
  rank: "Rankings",
  gsc: "Search Console",
  audit: "Site audit",
};

const ALERT_KICKER = {
  down: "ALERTE · SITE HORS LIGNE",
  up: "SITE DE NOUVEAU EN LIGNE",
  rank: "ALERTE · POSITIONS",
  gsc: "ALERTE · SEARCH CONSOLE",
  audit: "ALERTE · AUDIT DU SITE",
};

async function deliverAlert(alert, state) {
  const link = alert.project_id
    ? `${BASE_URL}/p/${alert.project_id}`
    : BASE_URL;
  const text = `${alert.body}\n\nOuvrir dans l'outil SEO : ${link}`;

  if (transport && ALERT_EMAILS.length) {
    await transport.sendMail({
      from: FROM,
      to: ALERT_EMAILS,
      subject: `Alerte · ${alert.title}`,
      text,
      html: layout({
        kicker: ALERT_KICKER[alert.kind] ?? "ALERTE",
        kickerColor: alert.kind === "up" ? "#7fd4a0" : ORANGE,
        title: alert.title,
        bodyHtml: `<div style="background:${MINT};border-radius:8px;padding:16px 18px">${paragraphs(alert.body)}</div>`,
        button: { label: "Ouvrir dans l'outil SEO", href: link },
      }),
    });
  }

  if (ASANA_TOKEN) {
    state.downTasks ??= {};
    const openDownTask = alert.project_id && state.downTasks[alert.project_id];
    if (alert.kind === "up" && openDownTask) {
      await asana("POST", `/tasks/${openDownTask}/stories`, { text });
      await asana("PUT", `/tasks/${openDownTask}`, { completed: true });
      delete state.downTasks[alert.project_id];
    } else if (alert.kind !== "up") {
      const project = await asanaProject(state);
      const task = await asana("POST", "/tasks", {
        name: `${KIND_LABEL[alert.kind] ?? "Alert"}: ${alert.title}`,
        notes: text,
        projects: [project],
      });
      if (alert.kind === "down" && alert.project_id)
        state.downTasks[alert.project_id] = task.gid;
    }
  }
}

async function sendAlerts(state) {
  const rows = query(
    "select id, project_id, kind, title, body, created_at from acsd_alert order by created_at",
  );
  if (!rows) return;
  state.alerts ??= {};
  for (const alert of rows) {
    if (state.alerts[alert.id]) continue;
    if (Date.now() - Date.parse(alert.created_at) > ALERT_MAX_AGE_MS) {
      state.alerts[alert.id] = "skipped";
      continue;
    }
    try {
      await deliverAlert(alert, state);
      state.alerts[alert.id] = new Date().toISOString();
      console.log(`alert delivered: ${alert.title}`);
    } catch (error) {
      console.error(`alert failed (${alert.title}): ${error.message}`);
      break; // try again next minute, in order
    } finally {
      saveState(state);
    }
  }
}

// ---- outbox (password resets, weekly e-mail) ----------------------------------------------

async function sendOutbox(state) {
  const rows = query(
    "select id, to_email, subject, text, html, created_at from acsd_outbox order by created_at",
  );
  if (!rows || !transport) return;
  state.outbox ??= {};
  for (const mail of rows) {
    if (state.outbox[mail.id]) continue;
    // A reset link is valid for an hour; other mail (weekly report) for 2 days.
    const maxAgeMs = mail.subject.includes("mot de passe")
      ? 60 * 60 * 1000
      : 48 * 60 * 60 * 1000;
    if (Date.now() - Date.parse(mail.created_at) > maxAgeMs) {
      state.outbox[mail.id] = "skipped";
      continue;
    }
    try {
      await transport.sendMail({
        from: FROM,
        to: mail.to_email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
      state.outbox[mail.id] = new Date().toISOString();
      console.log(`email sent to ${mail.to_email}: ${mail.subject}`);
    } catch (error) {
      console.error(`email failed for ${mail.to_email}: ${error.message}`);
    } finally {
      saveState(state);
    }
  }
}

async function tick() {
  const state = loadState();
  await sendOutbox(state);
  await sendInvites(state);
  await sendAlerts(state);
}

console.log(
  `acsd mailer started (smtp ${transport ? "on" : "off"}, alerts to ${ALERT_EMAILS.join(", ") || "nobody"}, asana ${ASANA_TOKEN ? "on" : "off"})`,
);
for (;;) {
  try {
    await tick();
  } catch (error) {
    console.error("tick error:", error.message);
  }
  await new Promise((resolve) => setTimeout(resolve, EVERY_MS));
}
