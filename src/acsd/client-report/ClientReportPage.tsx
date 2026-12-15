// ACSD - Client report page, like SE Ranking's Report Builder: the reports
// sent to this client (history) and the report templates, each one opening
// last month's report. Sending, e-mails, language and logo are in Settings.
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Btn, PageFrame, PageHead, Seg } from "@/client/components/optic";
import { PageLoading } from "@/client/components/Spinner";
import {
  listSentClientReports,
  previewClientReport,
  previewClientReportPages,
} from "./functions";
import {
  REPORT_TEMPLATES,
  TEMPLATE_IDS,
  templateId,
  type TemplateId,
} from "./templates";

export function ClientReportPage({ projectId }: { projectId: string }) {
  const [tab, setTab] = useState<"reports" | "templates">("reports");
  const [open, setOpen] = useState<TemplateId | null>(null);
  const sendTest = useMutation({
    mutationFn: () => previewClientReport({ data: { projectId, send: true } }),
    onSuccess: (result) =>
      result.sentTo
        ? toast.success(`Test e-mail sent to ${result.sentTo}.`)
        : toast.error("No Search Console data for last month."),
  });

  return (
    <PageFrame
      head={
        <PageHead
          title="Client report"
          description="Branded monthly reports for this client. Sending, e-mails, language, template and logo are in project Settings."
          actions={
            <Btn
              size="sm"
              onClick={() => sendTest.mutate()}
              disabled={sendTest.isPending}
            >
              Send me a test e-mail
            </Btn>
          }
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
        No report sent yet. Reports go out on the 3rd of every month once
        sending is on in project Settings. Open Templates to see what they look
        like.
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
            const [year, month] = report.month.split("-").map(Number);
            const end = new Date(Date.UTC(year, month, 0))
              .toISOString()
              .slice(0, 10);
            return (
              <tr key={report.month} className="border-t">
                <td className="p-3">
                  <a
                    href={report.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline"
                  >
                    {REPORT_TEMPLATES[templateId(report.contents)].name}
                  </a>
                </td>
                <td className="p-3">{day(report.sentAt)}</td>
                <td className="p-3">Every month, on the 3rd</td>
                <td className="p-3">
                  {report.language === "en" ? "English" : "Français"}
                </td>
                <td className="p-3">
                  {day(`${report.month}-01`)} – {day(end)}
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
  const pages = useQuery({
    queryKey: ["acsd-client-report-preview", projectId, template],
    queryFn: () =>
      previewClientReportPages({ data: { projectId, contents: template } }),
  });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Btn size="sm" variant="quiet" onClick={onBack}>
          ← Templates
        </Btn>
        <span className="font-medium">{REPORT_TEMPLATES[template].name}</span>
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
          No Search Console data for last month. Connect Search Console for this
          project to build the report.
        </p>
      )}
    </div>
  );
}
