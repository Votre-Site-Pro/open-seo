// ACSD - Client report page: who gets the monthly report, in which language,
// the client's logo, and a preview of last month's report.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Btn,
  PageFrame,
  PageHead,
  Panel,
  PanelHead,
  Seg,
  Switch,
} from "@/client/components/optic";
import { PageLoading } from "@/client/components/Spinner";
import { ClientLogo, clientReportKey } from "./ClientLogo";
import {
  getClientReportSettings,
  previewClientReport,
  saveClientReportSettings,
} from "./functions";

export function ClientReportPage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const settingsKey = clientReportKey(projectId);
  const previewKey = ["acsd-client-report-preview", projectId];
  const settings = useQuery({
    queryKey: settingsKey,
    queryFn: () => getClientReportSettings({ data: { projectId } }),
  });
  const preview = useQuery({
    queryKey: previewKey,
    queryFn: () => previewClientReport({ data: { projectId, send: false } }),
  });

  const [enabled, setEnabled] = useState(false);
  const [emails, setEmails] = useState("");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  useEffect(() => {
    if (!settings.data) return;
    setEnabled(settings.data.enabled);
    setEmails(settings.data.emails.join(", "));
    setLanguage(settings.data.language);
  }, [settings.data]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: settingsKey });
    void queryClient.invalidateQueries({ queryKey: previewKey });
  };
  const emailList = emails
    .split(/[,;\s]+/)
    .map((email) => email.trim())
    .filter(Boolean);

  const save = useMutation({
    mutationFn: () =>
      saveClientReportSettings({
        data: { projectId, enabled, emails: emailList, language },
      }),
    onSuccess: () => {
      toast.success("Saved.");
      refresh();
    },
    onError: () => toast.error("Check the e-mail addresses."),
  });
  const sendTest = useMutation({
    mutationFn: () => previewClientReport({ data: { projectId, send: true } }),
    onSuccess: (result) =>
      result.sentTo
        ? toast.success(`Test sent to ${result.sentTo}.`)
        : toast.error("No Search Console data for last month."),
  });

  if (settings.isPending) return <PageLoading />;
  if (settings.isError || !settings.data)
    return <p className="p-6">Couldn&rsquo;t load. Reload the page.</p>;

  return (
    <PageFrame
      head={
        <PageHead
          title="Client report"
          description="A branded report on last month, e-mailed to the client on the 3rd of every month from the Votre Site Pro mailbox."
          actions={
            <Btn
              size="sm"
              onClick={() => sendTest.mutate()}
              disabled={sendTest.isPending}
            >
              Send me a test
            </Btn>
          }
        />
      }
    >
      <div className="grid gap-6 p-4 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <Panel>
            <PanelHead title="Sending" />
            <div className="space-y-4 p-4 text-sm">
              <label className="flex items-center justify-between gap-3">
                <span>Send every month</span>
                <Switch
                  checked={enabled}
                  onCheckedChange={setEnabled}
                  aria-label="Send every month"
                />
              </label>
              <label className="block space-y-1">
                <span>Client e-mail(s)</span>
                <input
                  className="w-full rounded-md border px-2 py-1.5"
                  value={emails}
                  onChange={(event) => setEmails(event.target.value)}
                  placeholder="client@example.be, other@example.be"
                />
              </label>
              <div className="space-y-1">
                <span>Language</span>
                <Seg
                  label="Language"
                  value={language}
                  onChange={setLanguage}
                  options={[
                    { value: "fr", label: "Français" },
                    { value: "en", label: "English" },
                  ]}
                />
              </div>
              <Btn
                variant="primary"
                size="sm"
                onClick={() => save.mutate()}
                disabled={save.isPending || (enabled && !emailList.length)}
              >
                Save
              </Btn>
            </div>
          </Panel>

          <Panel>
            <PanelHead title="Client logo" />
            <div className="p-4">
              <ClientLogo projectId={projectId} />
            </div>
          </Panel>
        </div>

        <Panel>
          <PanelHead title="Preview: last month" />
          {preview.isPending ? (
            <PageLoading />
          ) : preview.data?.html ? (
            <iframe
              title="Client report preview"
              srcDoc={preview.data.html}
              sandbox=""
              className="h-[1400px] w-full border-0"
            />
          ) : (
            <p className="p-4 text-sm opacity-70">
              No Search Console data for last month. Connect Search Console for
              this project to send the report.
            </p>
          )}
        </Panel>
      </div>
    </PageFrame>
  );
}
