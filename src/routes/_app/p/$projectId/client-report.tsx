// ACSD - Client report page (src/acsd/client-report)
import { createFileRoute } from "@tanstack/react-router";
import { ClientReportPage } from "@/acsd/client-report/ClientReportPage";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/p/$projectId/client-report")({
  head: () => pageHead("Client report"),
  component: ClientReportRoute,
});

function ClientReportRoute() {
  const { projectId } = Route.useParams();
  return <ClientReportPage key={projectId} projectId={projectId} />;
}
