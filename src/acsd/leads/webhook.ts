// ACSD - public endpoint the clients' forms post to:
// POST /api/acsd/leads/<project token>
import { parseLeadBody } from "./parse";
import { findInboxProject, insertLead } from "./repository";

const LEADS_WEBHOOK_PREFIX = "/api/acsd/leads/";
const MAX_BODY_BYTES = 64 * 1024;

export async function handleLeadWebhook(request: Request) {
  if (request.method !== "POST")
    return new Response("Method not allowed", { status: 405 });
  const token = new URL(request.url).pathname.slice(
    LEADS_WEBHOOK_PREFIX.length,
  );
  if (!/^[a-f0-9]{48}$/.test(token))
    return new Response("Not found", { status: 404 });
  const projectId = await findInboxProject(token);
  if (!projectId) return new Response("Not found", { status: 404 });

  const body = await request.text();
  if (body.length > MAX_BODY_BYTES)
    return new Response("Too large", { status: 413 });
  const lead = parseLeadBody(request.headers.get("content-type") ?? "", body);
  if (!lead) return Response.json({ error: "No form fields" }, { status: 400 });
  await insertLead(projectId, lead);
  return Response.json({ ok: true });
}
