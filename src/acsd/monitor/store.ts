// ACSD - monitor memory and the alert queue the mailer container reads.
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { acsdAlert, acsdMonitorState } from "@/db/acsd.schema";
import { projects } from "@/db/schema";

export type AlertKind = "down" | "up" | "rank" | "gsc" | "audit";

export async function readState<T>(key: string): Promise<T | null> {
  const [row] = await db
    .select({ value: acsdMonitorState.value })
    .from(acsdMonitorState)
    .where(eq(acsdMonitorState.key, key))
    .limit(1);
  if (!row) return null;
  try {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- written by writeState with the same T
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function writeState(key: string, value: unknown) {
  const updatedAt = new Date().toISOString();
  const json = JSON.stringify(value);
  await db
    .insert(acsdMonitorState)
    .values({ key, value: json, updatedAt })
    .onConflictDoUpdate({
      target: acsdMonitorState.key,
      set: { value: json, updatedAt },
    });
}

export async function addAlert(alert: {
  projectId: string | null;
  kind: AlertKind;
  title: string;
  body: string;
}) {
  await db.insert(acsdAlert).values({
    id: crypto.randomUUID(),
    ...alert,
    createdAt: new Date().toISOString(),
  });
  console.log(`[acsd-monitor] alert: ${alert.title}`);
}

/** Live projects that have a website. */
export async function monitoredProjects() {
  return db
    .select({ id: projects.id, name: projects.name, domain: projects.domain })
    .from(projects)
    .where(and(isNull(projects.archivedAt), isNotNull(projects.domain)))
    .orderBy(desc(projects.createdAt));
}

export type MonitoredProject = Awaited<
  ReturnType<typeof monitoredProjects>
>[number] & { domain: string };
