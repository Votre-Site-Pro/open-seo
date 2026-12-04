// ACSD - self-hosted password reset by email: the link goes into the outbox
// and the mailer container sends it through the SMTP mailbox.
import { db } from "@/db";
import { acsdOutbox } from "@/db/acsd.schema";

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function queuePasswordResetEmail({
  user,
  url,
}: {
  user: { email: string; name?: string | null };
  url: string;
}) {
  const hello = user.name ? `Bonjour ${user.name},` : "Bonjour,";
  const text = `${hello}

Pour choisir un nouveau mot de passe pour votre espace SEO Votre Site Pro, ouvrez ce lien (valable 1 heure) :
${url}

Si vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas.

Votre Site Pro`;
  const safeUrl = escapeHtml(url);
  const html = `<p>${escapeHtml(hello)}</p>
<p>Pour choisir un nouveau mot de passe pour votre espace SEO Votre Site Pro, cliquez ici (lien valable 1 heure) :</p>
<p><a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#214040;color:#fff;border-radius:6px;text-decoration:none">Choisir un nouveau mot de passe</a></p>
<p>Si vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas.</p>
<p style="color:#666;font-size:13px">Si le bouton ne fonctionne pas : ${safeUrl}</p>
<p>Votre Site Pro</p>`;
  await db.insert(acsdOutbox).values({
    id: crypto.randomUUID(),
    toEmail: user.email,
    subject: "Nouveau mot de passe – Votre Site Pro",
    text,
    html,
    createdAt: new Date().toISOString(),
  });
}
