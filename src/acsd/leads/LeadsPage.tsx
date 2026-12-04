// ACSD - Leads page: form submissions the client's website sent here, plus
// how to connect Elementor Forms or JetFormBuilder.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DownloadSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  Btn,
  CopyButton,
  PageFrame,
  PageHead,
} from "@/client/components/optic";
import { PageLoading } from "@/client/components/Spinner";
import { getLeadsPage, regenerateLeadsToken, removeLead } from "./functions";

type Lead = Awaited<ReturnType<typeof getLeadsPage>>["leads"][number];

function csvCell(value: string | null) {
  const text = value ?? "";
  return /[",\n;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function downloadCsv(leads: Lead[]) {
  const header = [
    "Date",
    "Form",
    "Name",
    "Email",
    "Phone",
    "Message",
    "Page",
    "All fields",
  ];
  const rows = leads.map((lead) => [
    lead.createdAt,
    lead.formName,
    lead.name,
    lead.email,
    lead.phone,
    lead.message,
    lead.pageUrl,
    lead.fields.map(([label, value]) => `${label}: ${value}`).join(" | "),
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
  const url = URL.createObjectURL(
    new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function LeadsPage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["acsd-leads", projectId];
  const page = useQuery({
    queryKey,
    queryFn: () => getLeadsPage({ data: { projectId } }),
  });
  const regenerate = useMutation({
    mutationFn: () => regenerateLeadsToken({ data: { projectId } }),
    onSuccess: () => {
      toast.success("New webhook URL. Update it in the website's forms.");
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (leadId: string) => removeLead({ data: { projectId, leadId } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey }),
  });

  if (page.isPending) return <PageLoading />;
  if (page.isError || !page.data)
    return <p className="p-6">Leads couldn&rsquo;t load. Reload the page.</p>;

  const { leads, token } = page.data;
  const webhookUrl = `${window.location.origin}/api/acsd/leads/${token}`;

  return (
    <PageFrame
      head={
        <PageHead
          title="Leads"
          description="Form submissions from this client's website. Kept for 12 months, then deleted automatically."
          actions={
            leads.length ? (
              <Btn size="sm" onClick={() => downloadCsv(leads)}>
                <DownloadSimpleIcon aria-hidden />
                Export CSV
              </Btn>
            ) : null
          }
        />
      }
    >
      <div className="space-y-6 p-4">
        <ConnectForms
          webhookUrl={webhookUrl}
          onRegenerate={() => regenerate.mutate()}
          regenerating={regenerate.isPending}
        />
        {leads.length === 0 ? (
          <p className="text-sm opacity-70">
            No leads yet. They appear here as soon as a connected form is
            submitted.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left opacity-70">
                  <th className="p-2">Date</th>
                  <th className="p-2">Name</th>
                  <th className="p-2">Email</th>
                  <th className="p-2">Phone</th>
                  <th className="p-2">Message</th>
                  <th className="p-2">Form / page</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <LeadRow
                    key={lead.id}
                    lead={lead}
                    removing={remove.isPending && remove.variables === lead.id}
                    onRemove={() => remove.mutate(lead.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageFrame>
  );
}

function LeadRow({
  lead,
  removing,
  onRemove,
}: {
  lead: Lead;
  removing: boolean;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr
        className="cursor-pointer border-t align-top"
        onClick={() => setOpen(!open)}
      >
        <td className="whitespace-nowrap p-2">
          {new Date(lead.createdAt).toLocaleString()}
        </td>
        <td className="p-2">{lead.name}</td>
        <td className="p-2">
          {lead.email ? (
            <a href={`mailto:${lead.email}`}>{lead.email}</a>
          ) : null}
        </td>
        <td className="p-2">
          {lead.phone ? <a href={`tel:${lead.phone}`}>{lead.phone}</a> : null}
        </td>
        <td className="max-w-md truncate p-2">{lead.message}</td>
        <td className="p-2">
          <div>{lead.formName}</div>
          <div className="opacity-60">{lead.pageUrl}</div>
        </td>
        <td className="p-2">
          <Btn
            size="sm"
            variant="quiet"
            pending={removing}
            aria-label="Delete lead"
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
          >
            <TrashIcon aria-hidden />
          </Btn>
        </td>
      </tr>
      {open ? (
        <tr>
          <td colSpan={7} className="p-2">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              {lead.fields.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="opacity-70">{label}</dt>
                  <dd className="whitespace-pre-wrap">{value}</dd>
                </div>
              ))}
            </dl>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function ConnectForms({
  webhookUrl,
  onRegenerate,
  regenerating,
}: {
  webhookUrl: string;
  onRegenerate: () => void;
  regenerating: boolean;
}) {
  return (
    <details className="rounded border p-3">
      <summary className="cursor-pointer font-medium">
        Connect the website&rsquo;s forms
      </summary>
      <div className="mt-3 space-y-3 text-sm">
        <p>Webhook URL for this project (keep it private):</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="break-all rounded border px-2 py-1">
            {webhookUrl}
          </code>
          <CopyButton
            value={webhookUrl}
            label="Copy URL"
            successMessage="Webhook URL copied"
          />
          <Btn
            size="sm"
            variant="quiet"
            pending={regenerating}
            onClick={onRegenerate}
          >
            New URL
          </Btn>
        </div>
        <p>
          <strong>Elementor Forms:</strong> edit the form → Actions After Submit
          → add <em>Webhook</em> → paste the URL. Turn on &ldquo;Advanced
          Data&rdquo; to also get the form name and page.
        </p>
        <p>
          <strong>JetFormBuilder:</strong> edit the form → Post Submit Actions →
          add <em>Call Webhook</em> → paste the URL.
        </p>
        <p className="opacity-70">
          Keep the form&rsquo;s other actions (email to the client, etc.). This
          only adds a copy here. &ldquo;New URL&rdquo; stops the old one at
          once.
        </p>
      </div>
    </details>
  );
}
