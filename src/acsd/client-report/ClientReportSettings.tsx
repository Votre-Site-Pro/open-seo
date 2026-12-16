// ACSD - project Settings section "Client reports": the scheduled reports of
// this client, each with its template, weekly or monthly day, language and
// addresses. Add, change, preview, test, pause or delete one.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Btn, Seg, Switch } from "@/client/components/optic";
import { Section } from "@/client/features/settings/optic/layout";
import {
  clientReportPreviewUrl,
  deleteClientReportSchedule,
  listClientReportSchedules,
  saveClientReportSchedule,
  sendTestClientReport,
} from "./functions";
import type { Frequency } from "./period";
import type { Schedule } from "./schedules";
import {
  REPORT_TEMPLATES,
  TEMPLATE_IDS,
  templateId,
  type TemplateId,
} from "./templates";

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function frequencyText(frequency: Frequency, day: number) {
  if (frequency === "weekly")
    return `Every week, on ${WEEKDAYS[day - 1] ?? "Monday"}`;
  if (day === 31) return "Every month, on the last day";
  const suffix =
    day === 1 || day === 21
      ? "st"
      : day === 2 || day === 22
        ? "nd"
        : day === 3 || day === 23
          ? "rd"
          : "th";
  return `Every month, on the ${day}${suffix}`;
}

type Draft = {
  id: string | null;
  template: TemplateId;
  frequency: Frequency;
  day: number;
  language: "fr" | "en";
  emails: string;
  enabled: boolean;
};

const NEW_DRAFT: Draft = {
  id: null,
  template: "seo",
  frequency: "monthly",
  day: 3,
  language: "fr",
  emails: "",
  enabled: true,
};

const emailList = (text: string) =>
  text
    .split(/[,;\s]+/)
    .map((email) => email.trim())
    .filter(Boolean);

export function ClientReportSettings({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const key = ["acsd-client-report-schedules", projectId];
  const schedules = useQuery({
    queryKey: key,
    queryFn: () => listClientReportSchedules({ data: { projectId } }),
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: key });

  const save = useMutation({
    mutationFn: (value: Draft) =>
      saveClientReportSchedule({
        data: {
          projectId,
          id: value.id,
          template: value.template,
          frequency: value.frequency,
          day: value.day,
          language: value.language,
          emails: emailList(value.emails),
          enabled: value.enabled,
        },
      }),
    onSuccess: () => {
      toast.success("Report saved.");
      setDraft(null);
      refresh();
    },
    onError: () => toast.error("Check the e-mail addresses."),
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      deleteClientReportSchedule({ data: { projectId, id } }),
    onSuccess: () => {
      toast.success("Report deleted.");
      refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: (schedule: Schedule) =>
      saveClientReportSchedule({
        data: { ...schedule, enabled: !schedule.enabled },
      }),
    onSuccess: refresh,
  });
  const sendTest = useMutation({
    mutationFn: (
      schedule: Pick<Schedule, "template" | "language" | "frequency">,
    ) => sendTestClientReport({ data: { projectId, ...schedule } }),
    onSuccess: (result) =>
      result.sentTo
        ? toast.success(`Test e-mail sent to ${result.sentTo}.`)
        : toast.error("No Search Console data for that period."),
  });

  // Opens the last period's report in a new tab. The tab opens first so
  // phones don't block it as a pop-up.
  const preview = async (
    value: Pick<Schedule, "template" | "language" | "frequency">,
  ) => {
    const tab = window.open("", "_blank");
    try {
      const { url } = await clientReportPreviewUrl({
        data: { projectId, ...value },
      });
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch {
      tab?.close();
      toast.error("Couldn't open the preview.");
    }
  };

  return (
    <Section
      title="Client reports"
      description="Branded reports e-mailed to the client from the Votre Site Pro mailbox, with the full report as PDF. Add one per template and schedule."
      actions={
        draft ? null : (
          <Btn size="sm" onClick={() => setDraft(NEW_DRAFT)}>
            Add report
          </Btn>
        )
      }
    >
      <div className="space-y-3 p-4 text-sm">
        {schedules.data?.length === 0 && !draft ? (
          <p className="opacity-70">No report scheduled for this client yet.</p>
        ) : null}
        {schedules.data?.map((schedule) =>
          draft?.id === schedule.id ? null : (
            <div
              key={schedule.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border p-3"
            >
              <Switch
                checked={schedule.enabled}
                onCheckedChange={() => toggle.mutate(schedule)}
                aria-label="Send this report"
              />
              <div className="min-w-48 flex-1">
                <div className="font-medium">
                  {REPORT_TEMPLATES[schedule.template].name}
                </div>
                <div className="opacity-70">
                  {frequencyText(schedule.frequency, schedule.day)} ·{" "}
                  {schedule.language === "en" ? "English" : "Français"} ·{" "}
                  {schedule.emails.join(", ")}
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                <Btn
                  size="sm"
                  variant="quiet"
                  onClick={() => void preview(schedule)}
                >
                  Preview
                </Btn>
                <Btn
                  size="sm"
                  variant="quiet"
                  onClick={() => sendTest.mutate(schedule)}
                  disabled={sendTest.isPending}
                >
                  Send me a test
                </Btn>
                <Btn
                  size="sm"
                  variant="quiet"
                  onClick={() =>
                    setDraft({
                      ...schedule,
                      emails: schedule.emails.join(", "),
                    })
                  }
                >
                  Edit
                </Btn>
                <Btn
                  size="sm"
                  variant="quiet"
                  onClick={() => {
                    if (window.confirm("Delete this scheduled report?"))
                      remove.mutate(schedule.id);
                  }}
                >
                  Delete
                </Btn>
              </div>
            </div>
          ),
        )}
        {draft ? (
          <ScheduleForm
            draft={draft}
            onChange={setDraft}
            onCancel={() => setDraft(null)}
            onSave={() => save.mutate(draft)}
            onPreview={() => void preview(draft)}
            saving={save.isPending}
          />
        ) : null}
      </div>
    </Section>
  );
}

function ScheduleForm({
  draft,
  onChange,
  onCancel,
  onSave,
  onPreview,
  saving,
}: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onCancel: () => void;
  onSave: () => void;
  onPreview: () => void;
  saving: boolean;
}) {
  const set = (changes: Partial<Draft>) => onChange({ ...draft, ...changes });
  const field = "w-full rounded-md border px-2 py-1.5 text-sm";
  return (
    <div className="space-y-3 rounded-md border p-3">
      <label className="block space-y-1">
        <span>Report</span>
        <div className="flex gap-2">
          <select
            className={field}
            value={draft.template}
            onChange={(event) =>
              set({ template: templateId(event.target.value) })
            }
          >
            {TEMPLATE_IDS.map((id) => (
              <option key={id} value={id}>
                {REPORT_TEMPLATES[id].name}
              </option>
            ))}
          </select>
          <Btn size="sm" onClick={onPreview}>
            Preview
          </Btn>
        </div>
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <span>Frequency</span>
          <Seg
            label="Frequency"
            value={draft.frequency}
            onChange={(frequency) =>
              set({
                frequency,
                day: frequency === "weekly" ? 1 : 3,
              })
            }
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "weekly", label: "Weekly" },
            ]}
          />
        </div>
        <label className="space-y-1">
          <span className="block">
            {draft.frequency === "weekly" ? "On" : "On day"}
          </span>
          <select
            className={field}
            value={draft.day}
            onChange={(event) => set({ day: Number(event.target.value) })}
          >
            {draft.frequency === "weekly"
              ? WEEKDAYS.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))
              : Array.from({ length: 31 }, (_, index) => (
                  <option key={index} value={index + 1}>
                    {index === 30 ? "31 (last day)" : index + 1}
                  </option>
                ))}
          </select>
        </label>
        <div className="space-y-1">
          <span>Language</span>
          <Seg
            label="Language"
            value={draft.language}
            onChange={(language) => set({ language })}
            options={[
              { value: "fr", label: "Français" },
              { value: "en", label: "English" },
            ]}
          />
        </div>
      </div>
      <label className="block space-y-1">
        <span>Client e-mail(s)</span>
        <input
          className={field}
          value={draft.emails}
          onChange={(event) => set({ emails: event.target.value })}
          placeholder="client@example.be, other@example.be"
        />
      </label>
      <p className="opacity-70">
        {frequencyText(draft.frequency, draft.day)}, at 07:00 (Brussels).{" "}
        {draft.frequency === "weekly"
          ? "Covers the last 7 complete days (Google needs about 2 days to finish its numbers)."
          : "Covers the previous calendar month."}
      </p>
      <div className="flex gap-2">
        <Btn
          variant="primary"
          size="sm"
          onClick={onSave}
          disabled={saving || emailList(draft.emails).length === 0}
        >
          {draft.id ? "Save" : "Add report"}
        </Btn>
        <Btn size="sm" variant="quiet" onClick={onCancel}>
          Cancel
        </Btn>
      </div>
    </div>
  );
}
