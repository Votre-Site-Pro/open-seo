// ACSD - the client's logo (reports, client e-mails): preview, find it on the
// client's website, or upload one. Used in project Settings and on the Client
// report page; both read the same query.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Btn } from "@/client/components/optic";
import {
  findClientLogo,
  getClientReportSettings,
  uploadClientLogo,
} from "./functions";

async function readFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${file.type};base64,${btoa(binary)}`;
}

export const clientReportKey = (projectId: string) => [
  "acsd-client-report",
  projectId,
];

export function ClientLogo({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: clientReportKey(projectId),
    queryFn: () => getClientReportSettings({ data: { projectId } }),
  });
  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: clientReportKey(projectId),
    });
    void queryClient.invalidateQueries({
      queryKey: ["acsd-client-report-preview", projectId],
    });
  };
  const detect = useMutation({
    mutationFn: () => findClientLogo({ data: { projectId } }),
    onSuccess: (result) => {
      if (result.found) toast.success("Logo found on the website.");
      else toast.error("No logo found on the website. Upload one.");
      refresh();
    },
  });
  const upload = useMutation({
    mutationFn: async (file: File) =>
      uploadClientLogo({ data: { projectId, dataUri: await readFile(file) } }),
    onSuccess: (result) => {
      if (result.ok) toast.success("Logo saved.");
      else toast.error("Use a PNG, JPG, WebP or SVG under 400 KB.");
      refresh();
    },
  });

  const logo = settings.data?.logo;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex h-24 w-64 max-w-full items-center justify-center rounded-md border bg-white p-3">
        {logo ? (
          <img src={logo} alt="Client logo" className="max-h-16 max-w-full" />
        ) : (
          <span className="opacity-60">No logo yet</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="o-btn o-btn-secondary o-btn-sm cursor-pointer">
          {upload.isPending ? "Uploading…" : "Upload logo"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
              event.target.value = "";
            }}
          />
        </label>
        <Btn
          size="sm"
          variant="quiet"
          onClick={() => detect.mutate()}
          disabled={detect.isPending}
        >
          Find on website
        </Btn>
      </div>
      <p className="opacity-60">
        PNG or JPG, under 400 KB. Shown on the client&rsquo;s reports and
        monthly e-mail.
      </p>
    </div>
  );
}
