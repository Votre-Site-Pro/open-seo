// ACSD - lead storage. Leads older than a year are deleted when new ones
// arrive for the same project.
import { and, desc, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { acsdLead, acsdLeadInbox } from "@/db/acsd.schema";
import type { ParsedLead } from "./parse";

export const LEAD_RETENTION_DAYS = 365;

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export async function findInboxProject(token: string) {
  const [row] = await db
    .select({ projectId: acsdLeadInbox.projectId })
    .from(acsdLeadInbox)
    .where(eq(acsdLeadInbox.token, token))
    .limit(1);
  return row?.projectId ?? null;
}

export async function getOrCreateInboxToken(projectId: string) {
  const [row] = await db
    .select({ token: acsdLeadInbox.token })
    .from(acsdLeadInbox)
    .where(eq(acsdLeadInbox.projectId, projectId))
    .limit(1);
  if (row) return row.token;
  const token = newToken();
  await db
    .insert(acsdLeadInbox)
    .values({ projectId, token, createdAt: new Date().toISOString() })
    .onConflictDoNothing();
  // Another request may have created it first; that one wins.
  const [created] = await db
    .select({ token: acsdLeadInbox.token })
    .from(acsdLeadInbox)
    .where(eq(acsdLeadInbox.projectId, projectId))
    .limit(1);
  return created?.token ?? token;
}

export async function replaceInboxToken(projectId: string) {
  const token = newToken();
  await db
    .insert(acsdLeadInbox)
    .values({ projectId, token, createdAt: new Date().toISOString() })
    .onConflictDoUpdate({ target: acsdLeadInbox.projectId, set: { token } });
  return token;
}

export async function insertLead(projectId: string, lead: ParsedLead) {
  const now = new Date();
  const cutoff = new Date(
    now.getTime() - LEAD_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  await db
    .delete(acsdLead)
    .where(
      and(eq(acsdLead.projectId, projectId), lt(acsdLead.createdAt, cutoff)),
    );
  await db.insert(acsdLead).values({
    id: crypto.randomUUID(),
    projectId,
    formName: lead.formName,
    pageUrl: lead.pageUrl,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    message: lead.message,
    fields: JSON.stringify(lead.fields),
    createdAt: now.toISOString(),
  });
}

export async function listLeads(projectId: string, limit: number) {
  const rows = await db
    .select()
    .from(acsdLead)
    .where(eq(acsdLead.projectId, projectId))
    .orderBy(desc(acsdLead.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    ...row,
    fields: parseFields(row.fields),
  }));
}

export async function deleteLead(projectId: string, id: string) {
  await db
    .delete(acsdLead)
    .where(and(eq(acsdLead.projectId, projectId), eq(acsdLead.id, id)));
}

function parseFields(value: string): Array<[string, string]> {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((pair) =>
      Array.isArray(pair) && pair.length === 2
        ? [[String(pair[0]), String(pair[1])] as [string, string]]
        : [],
    );
  } catch {
    return [];
  }
}
