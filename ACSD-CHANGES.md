# ACSD fork of OpenSEO

Fork of [every-app/open-seo](https://github.com/every-app/open-seo), run by Votre Site Pro / ACSD at seo.votresitepro.be.

## How updates work

- `.github/workflows/acsd-sync-upstream.yml` merges upstream `main` into our `main` every Monday (or on demand from the Actions tab).
- It **merges**, never overwrites: our commits stay. On a conflict the run fails, GitHub emails the failure, and `main` is not touched.
- Every push to `main` runs CI. When CI passes, `.github/workflows/acsd-docker-image.yml` builds `ghcr.io/votre-site-pro/open-seo-standalone` and calls the Dokploy deploy webhook. A failed CI or build leaves `:latest` as it was, so the live site keeps running.

Dokploy (deploy.votresitepro.be, project SEO → openseo, raw compose): `OPENSEO_IMAGE=ghcr.io/votre-site-pro/open-seo-standalone:latest` in Environment, `pull_policy: always` under `x-app`, and the GHCR registry login (Pedro's `read:packages` classic token) under Settings → Registry.

The weekly sync rebuilds `pnpm-lock.yaml`/`package.json` (re-adding our packages) and `src/routeTree.gen.ts` itself when only those clash.

Secrets needed (repo Settings → Secrets → Actions):

- `SYNC_TOKEN`: fine-grained token for this repo with Contents + Workflows write.
- `DOKPLOY_DEPLOY_WEBHOOK`: the deploy webhook URL of the OpenSEO app in Dokploy (optional; without it, redeploy by hand).

## Rules for our changes

1. New features go in `src/acsd/`. Upstream never touches that folder.
2. When core code must change, keep the edit to a few lines that call into `src/acsd/`, mark it `// ACSD - <description>`, and list it below.
3. Do not edit upstream files under `.github/workflows/`; add new `acsd-*` files instead.

## Core files we touched

Resolve merge conflicts with this list: keep upstream's version, then re-apply our few marked lines.

| File                                                                                         | What we changed                                                                                                                                                                | Why                                                           |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `src/lib/auth.ts`                                                                            | imports + `acsdAuthPlugins(baseUrl)` in `plugins` (password mode) + ACSD tables spread into both adapter `schema`s + `sendResetPassword: queuePasswordResetEmail` (standalone) | 2FA + passkeys, reset by email                                |
| `src/lib/auth-client.ts`                                                                     | `twoFactorClient()`, `passkeyClient()`                                                                                                                                         | 2FA + passkeys                                                |
| `src/middleware/ensure-user/hosted.ts`                                                       | `assertSecondFactorReady(session.user)`                                                                                                                                        | server refuses accounts without 2FA                           |
| `src/db/better-auth-schema.ts`, `src/db/pg/better-auth-schema.ts`                            | `twoFactorEnabled` column on `user`                                                                                                                                            | 2FA plugin flag                                               |
| `src/routes/_auth.sign-in.tsx`                                                               | passkey button + 2FA code step (`twoFactorStep`) + "Forgot password?" link                                                                                                     | sign-in                                                       |
| `src/routes/forgot-password.tsx`, `src/routes/reset-password.tsx`                            | `isHostedMode` also true in password mode                                                                                                                                      | reset by email                                                |
| `src/server/lib/dataforseo/client.ts`                                                        | non-hosted branch of `meterDataforseoCalls` → `settleWithCost(...)`                                                                                                            | spend per project                                             |
| `src/server/lib/dataforseo/ai-tracking-billing.ts`                                           | non-hosted path calls `recordProviderCost(...)`                                                                                                                                | spend per project                                             |
| `src/client/features/audit/results/ResultsView.tsx`                                          | `<HealthScore />` above `<Overview />` + its import                                                                                                                            | website health score                                          |
| `src/server/mcp/tools/site-audit-tools.ts`                                                   | `get_audit_status` adds `healthScore` (structured) and one sentence (text) via `getAuditHealth` / `describeAuditHealth`                                                        | health score for agents and reports                           |
| `src/client/features/domain/DomainOverviewPage.tsx`                                          | `<DomainAuthority />` under the summary, only when `overview` exists + its import                                                                                              | domain authority on Domain Overview                           |
| `src/client/features/auth/AuthPage.tsx`                                                      | `BrandLockup` shows `<BrandLogo />` (Votre Site Pro) instead of the OpenSEO wordmark; used by sign-in and onboarding                                                           | branding                                                      |
| `src/client/components/StatusScreen.tsx`                                                     | `<BrandLogo />` instead of `<Wordmark />`                                                                                                                                      | branding                                                      |
| `src/public/favicon*`, `android-chrome-*`, `apple-touch-icon.png`                            | Votre Site Pro icons. On an upstream merge always keep ours (`git checkout --ours`)                                                                                            | branding                                                      |
| `src/server/features/reports/sharePage.tsx`, `reportSocialImage.tsx` (+ `sharePage.test.ts`) | Shared report page and link preview say Votre Site Pro (`BRAND_NAME`) instead of OpenSEO; the button links to votresitepro.be                                                  | branding                                                      |
| `src/server.ts`                                                                              | import + `handleAcsdRequest(...)` before the upstream routes + `runAcsdScheduled(cron)` after the import pause; both live in `src/acsd/server.ts` (add new routes there)       | our routes and cron jobs                                      |
| `src/client/navigation/items.ts`                                                             | "Client report" and "Leads" items (marked `// ACSD`)                                                                                                                           | navigation                                                    |
| `src/routes/r/$reportId.ts`, `src/routes/s/$token/raw.ts` (+ their tests mock it)            | `document.html` goes through `withClientHeader(projectId, …)`                                                                                                                  | VSP header with the client's logo on every report             |
| `src/server/features/gsc/services/GscService.ts`                                             | `getWeeklyPerformance` daily row limit fits both ranges instead of a fixed 20                                                                                                  | monthly client report needs ~62 days                          |
| `src/routeTree.gen.ts`                                                                       | generated: `client-report` and `leads` routes                                                                                                                                  | regenerate on merge                                           |
| `src/client/features/projects/ProjectGeneralSettings.tsx`                                    | "Client logo" section (`<ClientLogo />`)                                                                                                                                       | client logo per project                                       |
| `src/routes/_app/route.tsx`                                                                  | `component` wrapped in `<SecurityGate>`                                                                                                                                        | forces 2FA setup                                              |
| `src/routes/_app/settings/index.tsx`                                                         | `<AcsdSettings />` (`src/acsd/AcsdSettings.tsx`)                                                                                                                               | passkeys, backup codes, DataForSEO spend                      |
| `scripts/check-db-schema.ts`                                                                 | skips our `9xxx` migrations and `user.two_factor_enabled`                                                                                                                      | upstream's CI database check only knows its own journal       |
| `vite.config.ts`                                                                             | `strictExecutionOrder` for the server build                                                                                                                                    | without it the passkey library stops the built worker         |
| `tests/domain-overview-filters.perf.spec.ts`                                                 | does not count the domain authority request as the summary                                                                                                                     | the panel asks for the same domain                            |
| `package.json`, `pnpm-lock.yaml`                                                             | `@better-auth/passkey` (same version as `better-auth`), `uqr`                                                                                                                  | the sync workflow re-adds them if upstream's lockfile clashes |

New files (no conflicts possible): `src/acsd/**`, `scripts/acsd/**`, `src/db/acsd.ts`, `src/db/acsd-leads.schema.ts`, `src/db/pg/acsd-leads.schema.ts`, `drizzle/*/9002_acsd_leads.sql`, `src/db/acsd-auth.schema.ts`, `src/db/pg/acsd-auth.schema.ts`, `src/db/acsd-auth.flow.test.ts`, `src/db/acsd-costs.schema.ts`, `src/db/pg/acsd-costs.schema.ts`, `src/db/acsd-monitor.schema.ts`, `src/db/pg/acsd-monitor.schema.ts`, `drizzle/*/9003_acsd_monitor.sql`, `drizzle/*/9004_acsd_provider_cost.sql`, `drizzle/*/9005_acsd_outbox.sql`, `src/db/acsd-client-report.schema.ts`, `src/db/pg/acsd-client-report.schema.ts`, `drizzle/*/9006_acsd_client_report.sql`, `drizzle/*/9007_acsd_client_report_contents.sql`, `drizzle/*/9008_acsd_client_report_schedule.sql`, `src/routes/_app/p/$projectId/client-report.tsx`, `deploy/acsd/**`, `drizzle/sqlite/9001_acsd_passkey_two_factor.sql`, `drizzle/pg/9001_acsd_passkey_two_factor.sql`.

Migrations: ours are numbered `9xxx` so they never take an upstream number. D1 tracks applied migrations by file name, so new upstream ones still apply. They are not in drizzle's journal; never run `db:generate` without moving our tables into it first.

Do not name a file of ours `src/db/*.schema.ts` if it imports `./provider`: upstream's `db:check` loads every such file in plain Node (that is why the barrel is `src/db/acsd.ts`).

## Sign-in security (password mode)

- Password sign-in → code from an authenticator app (or a backup code). "Trust this device" skips it for 30 days.
- Passkey sign-in (fingerprint, face, device PIN) → straight in, no code.
- An account without 2FA can't use the app (server returns FORBIDDEN, the app shows the setup screen).
- Forgot password: "Forgot password?" on the sign-in page emails a link (valid 1 hour, French, sent by the mailer from the `acsd_outbox` table). 2FA stays on after the reset.
- Lost phone and no backup codes: the operator runs `reset-password` (docs/SELF_HOSTING_DOCKER.md); in this fork that also turns 2FA off, so the user sets it up again at the next sign-in.

## Leads (form submissions)

- Each project has a private webhook: `POST /api/acsd/leads/<token>` (Leads page → "Connect the website's forms").
- Works with Elementor Forms (Webhook action, simple or "Advanced Data") and JetFormBuilder (Call Webhook). Name, email, phone and message are picked from the field labels (EN/FR/NL/RO); every field is kept as sent. IP address and browser are dropped.
- Kept 12 months, then deleted when the next lead arrives for that project. CSV export on the page.

## Site alerts (Monitor)

- **Turned off 22 Dec 2026** (reported broken sites as back online; code kept in `src/acsd/monitor/uptime.ts`). Every 5 min (`*/5` cron): each project's site is fetched; 2 failures in a row → "Site down", first success after → "Site back up".
- Nightly (`17 3` cron, UTC): rankings (after each new rank check, keywords that were top 20 and fell 5+ places or out), Search Console clicks (last 7 days vs the 7 before, -30% or more with at least 20 clicks; at most once a week per project), site audit (critical issue types that grew since the previous completed audit).
- Alerts are rows in `acsd_alert`. The `acsd-mailer` container (`deploy/acsd/mailer`, image `ghcr.io/votre-site-pro/acsd-mailer`) emails them to `ALERT_EMAILS` and opens a task per alert in the Asana project "Monitor - site alerts" (created on first use, or `ASANA_PROJECT_GID`); "back up" closes the "down" task. It also sends OpenSEO's invitation emails.
- Mailer env (Dokploy): `SMTP_PASS` (password of the pedro@votresitepro.be mailbox; host defaults to `smtp.hostinger.com:465`, the same as WP Mail SMTP on votresitepro.be), optional `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`, `MAIL_FROM`, `BASE_URL`, `ALERT_EMAILS`, `ASANA_TOKEN` (Asana personal access token).

## Website health score (Site Audit)

- SE Ranking style 0-100 score above the audit summary: gauge (red under 50, amber 50-79, green 80+), errors / warnings / notices, pages crawled, change since the previous completed audit of the project and a small trend line.
- Score = 100 x (1 - sum over issue types of weight x share of pages affected). Weights: error 1, warning 0.5, notice 0. Each type takes off at most 10% of pages' worth, so one site-wide issue can't zero the score. "Crawl stopped early" notes are not scored. Settings: `src/acsd/health-score/config.ts`.
- `get_audit_status` (MCP) returns it as `healthScore` for finished audits, for the monthly client reports.

## Domain authority (Domain Overview)

- Panel under the domain summary: DataForSEO's authority score 0-100 (Backlinks API `rank`, not Moz DA) as a gauge, change over 12 months, referring domains, backlinks, link spam score, new/lost referring domains, link to Backlinks.
- Uses the Backlinks page's own call and cache (one backlinks summary + history per lookup), so opening Backlinks for the same domain right after costs nothing.

## Monthly client report

- Project → **Client report**: turn on, client e-mail(s), French or English, client logo (found on the client's website or uploaded), preview of last month and "Send me a test".
- On the 3rd of each month at 07:00 Brussels (Search Console needs ~2 days to finish a day), each enabled project's client gets last month's report from the VSP mailbox: Google visits, impressions, average position, enquiries (leads), visits per day, top 5 pages and searches, health score, button to espace.votresitepro.be, link to a web version that can be saved as PDF (signed URL, no sign-in).
- Once per project and month (state key `client-report:<YYYY-MM>:<projectId>`). Code: `src/acsd/client-report/`.
- The e-mail links to the full report: landscape pages in the VSP deck style (cover with the knot pattern, summary cards, visits per day, top pages, top searches, tracked keyword positions, health score + client area), Gabarito font; "Télécharger en PDF" prints it as a PDF.
- Templates like SE Ranking's Report Builder (`src/acsd/client-report/templates.ts`): SEO report (full), Monthly rankings & traffic, Rankings overview, Rankings & competitors, Competitor overview, Traffic overview (with Google Analytics), Organic traffic, Rankings & website audit, Website audit overview, Website audit issues. Pages come from Search Console, Google Analytics (if connected), rank tracking (if set up), site audit, and competitors (DataForSEO SERP competitors on the top 20 tracked keywords, once per project and month, kept in `acsd_monitor_state`).
- Project Settings → General: "Client logo" and "Client reports": any number of scheduled reports per client, each with its template, Weekly (on a weekday) or Monthly (day 1–31, 31 = last day), language and addresses; Preview, Send me a test, Edit, pause, Delete. Table `acsd_client_report_schedule` (migration 9008 copies the old single setting as "monthly on the 3rd"). Weekly reports cover the 7 complete days ending 3 days before sending (Search Console lag); monthly ones the previous calendar month. Sent at 06:00 UTC on the day; history keys `client-report:<scheduleId>:<period>`.
- Project → Client report: Reports (history of sent reports, opens the PDF) and Templates (open any template on last month's data).
- Every saved report (app, shared page, PDF) gets a header with the client's logo and "Rapport préparé par Votre Site Pro".

## Weekly team e-mail (Votre Site Pro) - turned off 15 Dec 2026

- Pedro wants reports per client, not a summary to him, so the cron no longer calls it. The preview route still works.
- Every Monday from 07:00 (Brussels) each user gets one French e-mail with the projects they can open: Search Console clicks, impressions, CTR and position vs the week before, the queries that gained or lost most, leads received and the latest health score. Votre Site Pro colours, sent from the VSP mailbox through the outbox + mailer. Projects without Search Console or without impressions are left out.
- Runs from the 5-minute cron (`src/acsd/monitor/run.ts`), once per week (state key `weekly-email:<monday>`). Preview for the signed-in user: `/api/acsd/weekly-email/preview`, add `?send=1` to mail it to yourself.
- Code: `src/acsd/weekly-email/`. Replaces upstream's weekly report, which only exists on hosted OpenSEO.

## DataForSEO spend per project

- Every DataForSEO call made in self-hosted mode adds its real USD cost to `acsd_provider_cost` (month, organization, project, feature). Recording never blocks or breaks the call.
- Settings → "DataForSEO spend": pick a month (last 6), see each project's total and what it went on (rank checks, audits, AI prompts, research…). Use it to price each client's plan.
- Calls made before this was installed are not counted.
