// ACSD - all our hooks into src/server.ts, so upstream merges only touch two lines there.
import { usesBetterAuth, type getAuthMode } from "@/lib/auth-mode";

/** ACSD - our /api/acsd/* routes; null when the request isn't one of them. */
export function handleAcsdRequest(
  request: Request,
  authMode: ReturnType<typeof getAuthMode>,
): Promise<Response> | null {
  const { pathname } = new URL(request.url);

  // ACSD - weekly e-mail preview for the signed-in user (src/acsd/weekly-email)
  if (
    pathname === "/api/acsd/weekly-email/preview" &&
    usesBetterAuth(authMode)
  ) {
    return import("@/acsd/weekly-email/preview").then(
      ({ handleWeeklyEmailPreview }) => handleWeeklyEmailPreview(request),
    );
  }

  // ACSD - client report web version (signed link) and logo (src/acsd/client-report)
  if (pathname.startsWith("/api/acsd/client-report/view/")) {
    return import("@/acsd/client-report/http").then(
      ({ handleClientReportView }) => handleClientReportView(request),
    );
  }
  if (pathname.startsWith("/api/acsd/client-logo/")) {
    return import("@/acsd/client-report/http").then(({ handleClientLogo }) =>
      handleClientLogo(pathname),
    );
  }

  // ACSD - public form-lead webhook (src/acsd/leads)
  if (pathname.startsWith("/api/acsd/leads/")) {
    return import("@/acsd/leads/webhook").then(({ handleLeadWebhook }) =>
      handleLeadWebhook(request),
    );
  }

  return null;
}

/** ACSD - site alerts and client reports (src/acsd/monitor); a failure never stops upstream's jobs. */
export async function runAcsdScheduled(cron: string): Promise<void> {
  try {
    const { runAcsdMonitor } = await import("@/acsd/monitor/run");
    await runAcsdMonitor(cron);
  } catch (err) {
    console.error("[acsd-monitor] failed:", err);
  }
}
