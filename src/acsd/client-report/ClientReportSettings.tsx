// ACSD - project Settings section for the monthly client report: on/off,
// client e-mails, language and which report is sent.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Btn, Seg, Switch } from "@/client/components/optic";
import { Row, Section } from "@/client/features/settings/optic/layout";
import { clientReportKey } from "./ClientLogo";
import {
  clientReportPreviewUrl,
  getClientReportSettings,
  saveClientReportSettings,
} from "./functions";
import {
  REPORT_TEMPLATES,
  TEMPLATE_IDS,
  templateId,
  type TemplateId,
} from "./templates";

export function ClientReportSettings({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: clientReportKey(projectId),
    queryFn: () => getClientReportSettings({ data: { projectId } }),
  });
  const [enabled, setEnabled] = useState(false);
  const [emails, setEmails] = useState("");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [contents, setContents] = useState<TemplateId>("seo");
  useEffect(() => {
    if (!settings.data) return;
    setEnabled(settings.data.enabled);
    setEmails(settings.data.emails.join(", "));
    setLanguage(settings.data.language);
    setContents(settings.data.contents);
  }, [settings.data]);

  const emailList = emails
    .split(/[,;\s]+/)
    .map((email) => email.trim())
    .filter(Boolean);
  const save = useMutation({
    mutationFn: () =>
      saveClientReportSettings({
        data: { projectId, enabled, emails: emailList, language, contents },
      }),
    onSuccess: () => {
      toast.success("Saved.");
      void queryClient.invalidateQueries({
        queryKey: clientReportKey(projectId),
      });
      void queryClient.invalidateQueries({
        queryKey: ["acsd-client-report-preview", projectId],
      });
    },
    onError: () => toast.error("Check the e-mail addresses."),
  });

  // Opens last month's report for the chosen template in a new tab. The tab
  // opens first so phones don't block it as a pop-up.
  const openPreview = async () => {
    const tab = window.open("", "_blank");
    try {
      const { url } = await clientReportPreviewUrl({
        data: { projectId, contents },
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
      title="Monthly client report"
      description="E-mailed to the client on the 3rd of every month from the Votre Site Pro mailbox, with the full report as PDF."
      footer={
        <Btn
          variant="primary"
          size="sm"
          onClick={() => save.mutate()}
          disabled={
            !settings.data || save.isPending || (enabled && !emailList.length)
          }
        >
          Save
        </Btn>
      }
    >
      <Row label="Send every month">
        <Switch
          checked={enabled}
          onCheckedChange={setEnabled}
          aria-label="Send every month"
        />
      </Row>
      <Row label="Client e-mail(s)" field>
        <input
          className="w-full rounded-md border px-2 py-1.5 text-sm"
          value={emails}
          onChange={(event) => setEmails(event.target.value)}
          placeholder="client@example.be, other@example.be"
        />
      </Row>
      <Row label="Language">
        <Seg
          label="Language"
          value={language}
          onChange={setLanguage}
          options={[
            { value: "fr", label: "Français" },
            { value: "en", label: "English" },
          ]}
        />
      </Row>
      <Row label="Report" description="The template the client receives." field>
        <div className="flex gap-2">
          <select
            className="w-full rounded-md border px-2 py-1.5 text-sm"
            value={contents}
            onChange={(event) => setContents(templateId(event.target.value))}
          >
            {TEMPLATE_IDS.map((id) => (
              <option key={id} value={id}>
                {REPORT_TEMPLATES[id].name}
              </option>
            ))}
          </select>
          <Btn size="sm" onClick={() => void openPreview()}>
            Preview
          </Btn>
        </div>
      </Row>
    </Section>
  );
}
