// ACSD - Client report page, like SE Ranking's Report Builder: the reports
// sent to this client (history) and the templates, each one opening the last
// period's report. Scheduling, logo and addresses are in project Settings.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Btn, PageFrame, PageHead, Seg } from "@/client/components/optic";
import { PageLoading } from "@/client/components/Spinner";
import { frequencyText } from "./ClientReportSettings";
import { listSentClientReports, previewClientReportPages } from "./functions";
import { periodFromKey, type Frequency } from "./period";
import { REPORT_TEMPLATES, TEMPLATE_IDS, type TemplateId } from "./templates";

export function ClientReportPage({ projectId }: { projectId: string }) {
  const [tab, setTab] = useState<"reports" | "templates">("reports");
  const [open, setOpen] = useState<TemplateId | null>(null);
  return (
    <PageFrame
      head={
        <PageHead
          title="Client report"
          description="Branded reports for this client. Schedule them (weekly or monthly), set the logo and addresses in project Settings."
        />
      }
    >
      <div className="space-y-4 p-4">
        <Seg
          label="Client report"
          value={tab}
          onChange={(value) => {
            setTab(value);
            setOpen(null);
          }}
          options={[
            { value: "reports", label: "Reports" },
            { value: "templates", label: "Templates" },
          ]}
        />
        {tab === "reports" ? (
          <SentReports projectId={projectId} />
        ) : open ? (
          <ReportPreview
            projectId={projectId}
            template={open}
            onBack={() => setOpen(null)}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {TEMPLATE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setOpen(id)}
                className="min-h-24 rounded-lg border bg-white p-4 text-left text-sm font-medium hover:border-current"
              >
                {REPORT_TEMPLATES[id].name}
                <span className="mt-2 block text-xs font-normal opacity-60">
                  {REPORT_TEMPLATES[id].sections.length} section
                  {REPORT_TEMPLATES[id].sections.length > 1 ? "s" : ""}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </PageFrame>
  );
}

function SentReports({ projectId }: { projectId: string }) {
  const reports = useQuery({
    queryKey: ["acsd-client-reports-sent", projectId],
    queryFn: () => listSentClientReports({ data: { projectId } }),
  });
  if (reports.isPending) return <PageLoading />;
  if (!reports.data?.length)
    return (
      <p className="text-sm opacity-70">
        No report sent yet. Schedule reports in project Settings (weekly or
        monthly); each one sent shows up here. Open Templates to see what they
        look like.
      </p>
    );
  const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
  const day = (value: string) => date.format(Date.parse(value));
  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase opacity-70">
            <th className="p-3">Report title</th>
            <th className="p-3">Sent</th>
            <th className="p-3">Frequency</th>
            <th className="p-3">Language</th>
            <th className="p-3">Report period</th>
            <th className="p-3">To</th>
          </tr>
        </thead>
        <tbody>
          {reports.data.map((report) => {
            const period = periodFromKey(report.periodKey);
            return (
              <tr
                key={`${report.scheduleId}-${report.periodKey}`}
                className="border-t"
              >
                <td className="p-3">
                  <a
                    href={report.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline"
                  >
                    {REPORT_TEMPLATES[report.template].name}
                  </a>
                </td>
                <td className="p-3">{day(report.sentAt)}</td>
                <td className="p-3">
                  {frequencyText(report.frequency, report.day)}
                </td>
                <td className="p-3">
                  {report.language === "en" ? "English" : "Français"}
                </td>
                <td className="p-3">
                  {period
                    ? `${day(period.range.startDate)} – ${day(period.range.endDate)}`
                    : report.periodKey}
                </td>
                <td className="p-3">{report.to.join(", ")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ReportPreview({
  projectId,
  template,
  onBack,
}: {
  projectId: string;
  template: TemplateId;
  onBack: () => void;
}) {
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const pages = useQuery({
    queryKey: [
      "acsd-client-report-preview",
      projectId,
      template,
      frequency,
      language,
    ],
    queryFn: () =>
      previewClientReportPages({
        data: { projectId, template, frequency, language },
      }),
  });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Btn size="sm" variant="quiet" onClick={onBack}>
          ← Templates
        </Btn>
        <span className="font-medium">{REPORT_TEMPLATES[template].name}</span>
        <Seg
          label="Period"
          value={frequency}
          onChange={setFrequency}
          options={[
            { value: "monthly", label: "Last month" },
            { value: "weekly", label: "Last week" },
          ]}
        />
        <Seg
          label="Language"
          value={language}
          onChange={setLanguage}
          options={[
            { value: "fr", label: "FR" },
            { value: "en", label: "EN" },
          ]}
        />
        {pages.data?.webUrl ? (
          <a
            href={pages.data.webUrl}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Open in a new tab / download PDF
          </a>
        ) : null}
      </div>
      {pages.isPending ? (
        <PageLoading />
      ) : pages.data?.html ? (
        <iframe
          title={REPORT_TEMPLATES[template].name}
          srcDoc={pages.data.html}
          sandbox=""
          className="h-[calc(100vh-260px)] min-h-[600px] w-full rounded-lg border-0"
        />
      ) : (
        <p className="text-sm opacity-70">
          No Search Console data for that period. Connect Search Console for
          this project to build the report.
        </p>
      )}
    </div>
  );
}
