// ACSD - every 5 minutes: is each project's site answering? Two failures in
// a row (about 10 minutes) raise "down"; the first success after that raises
// "back up".
import {
  addAlert,
  readState,
  writeState,
  type MonitoredProject,
} from "./store";

const FAILS_BEFORE_ALERT = 2;
const TIMEOUT_MS = 20_000;

type UptimeState = { fails: number; down: boolean; since?: string };

async function probe(domain: string): Promise<string | null> {
  try {
    const response = await fetch(`https://${domain}/`, {
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": "VotreSitePro-Monitor/1.0" },
    });
    await response.body?.cancel();
    return response.status >= 500 ? `HTTP ${response.status}` : null;
  } catch (error) {
    return error instanceof Error ? error.message : "no answer";
  }
}

export async function checkUptime(projects: MonitoredProject[]) {
  await Promise.all(
    projects.map(async (project) => {
      const key = `up:${project.id}`;
      const state = (await readState<UptimeState>(key)) ?? {
        fails: 0,
        down: false,
      };
      const problem = await probe(project.domain);

      if (problem) {
        const next = { ...state, fails: state.fails + 1 };
        if (!state.down && next.fails >= FAILS_BEFORE_ALERT) {
          next.down = true;
          next.since = new Date().toISOString();
          await addAlert({
            projectId: project.id,
            kind: "down",
            title: `Site down: ${project.domain}`,
            body: `https://${project.domain}/ is not answering (${problem}).\nChecked twice, 5 minutes apart.`,
          });
        }
        await writeState(key, next);
        return;
      }

      if (state.down) {
        const minutes = state.since
          ? Math.round((Date.now() - Date.parse(state.since)) / 60_000)
          : null;
        await addAlert({
          projectId: project.id,
          kind: "up",
          title: `Site back up: ${project.domain}`,
          body: `https://${project.domain}/ answers again${minutes ? ` (down about ${minutes} min)` : ""}.`,
        });
      }
      if (state.fails || state.down)
        await writeState(key, { fails: 0, down: false });
    }),
  );
}
