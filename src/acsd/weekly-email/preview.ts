// ACSD - /api/acsd/weekly-email/preview: this week's e-mail for the signed-in
// user, in the browser; ?send=1 also mails it to their own address.
import { getAuth } from "@/lib/auth";
import { assertSecondFactorReady } from "@/acsd/auth/second-factor";
import { previewWeeklyEmail } from "./run";

export async function handleWeeklyEmailPreview(request: Request) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user?.id || !session.user.email)
    return new Response("Sign in first", { status: 401 });
  try {
    assertSecondFactorReady(session.user);
  } catch {
    return new Response("Finish two-factor sign-in first", { status: 401 });
  }
  const send = new URL(request.url).searchParams.get("send") === "1";
  const email = await previewWeeklyEmail(
    { id: session.user.id, email: session.user.email },
    send,
  );
  if (!email) return new Response("No week to show", { status: 404 });
  const notice = send
    ? `<p style="font-family:sans-serif;text-align:center">Sent to ${session.user.email}</p>`
    : "";
  return new Response(notice + email.html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
