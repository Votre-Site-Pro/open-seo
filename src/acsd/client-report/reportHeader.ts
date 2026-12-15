// ACSD - Votre Site Pro header with the client's logo on top of every saved
// report (in the app, on the shared page and in the PDF export).
import { getSettings } from "./repository";
import { VSP_LOGO_TEAL } from "./vspLogo";

function escapeAttribute(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

export async function withClientHeader(projectId: string, html: string) {
  const { logo } = await getSettings(projectId);
  const client = logo
    ? `<img src="${escapeAttribute(logo)}" alt="" style="display:block;max-height:56px;max-width:220px;width:auto;height:auto">`
    : "";
  const header = `<div style="font-family:Montserrat,Helvetica,Arial,sans-serif;background:#fff;border-top:6px solid #F26A2E;border-bottom:1px solid #e3ecea;padding:20px 32px;display:flex;align-items:center;justify-content:space-between;gap:24px;-webkit-print-color-adjust:exact;print-color-adjust:exact">${client || "<span></span>"}<div style="text-align:right;font-size:10px;color:#5f6b6b">Rapport préparé par<br><img src="${VSP_LOGO_TEAL}" alt="Votre Site Pro" width="123" height="35" style="margin-top:4px"></div></div>`;
  const body = /<body[^>]*>/i.exec(html);
  if (!body) return header + html;
  const at = body.index + body[0].length;
  return html.slice(0, at) + header + html.slice(at);
}
