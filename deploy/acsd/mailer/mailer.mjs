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

// ---- invitations -----------------------------------------------------------

function inviteBody(link, inviter, expires) {
  const until = new Date(expires).toLocaleDateString("fr-BE");
  const text = `Bonjour,

${inviter} vous invite à rejoindre l'espace SEO de Votre Site Pro.

Créez votre compte avec cette adresse e-mail en ouvrant ce lien :
${link}

Le lien est valable jusqu'au ${until}.

Votre Site Pro`;
  const html = `<p>Bonjour,</p>
<p>${escapeHtml(inviter)} vous invite à rejoindre l'espace <strong>SEO</strong> de Votre Site Pro.</p>
<p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#214040;color:#fff;border-radius:6px;text-decoration:none">Accepter l'invitation</a></p>
<p>Créez votre compte avec cette adresse e-mail. Le lien est valable jusqu'au ${until}.</p>
<p style="color:#666;font-size:13px">Si le bouton ne fonctionne pas : ${link}</p>
<p>Votre Site Pro</p>`;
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

async function deliverAlert(alert, state) {
  const link = alert.project_id
    ? `${BASE_URL}/p/${alert.project_id}`
    : BASE_URL;
  const text = `${alert.body}\n\nOpen in OpenSEO: ${link}`;

  if (transport && ALERT_EMAILS.length) {
    await transport.sendMail({
      from: FROM,
      to: ALERT_EMAILS,
      subject: `[Monitor] ${alert.title}`,
      text,
      html: `<p><strong>${escapeHtml(alert.title)}</strong></p><pre style="font:14px/1.5 system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(alert.body)}</pre><p><a href="${link}">Open in OpenSEO</a></p>`,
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
