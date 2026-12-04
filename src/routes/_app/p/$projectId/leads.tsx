// ACSD - Leads page (src/acsd/leads)
import { createFileRoute } from "@tanstack/react-router";
import { LeadsPage } from "@/acsd/leads/LeadsPage";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/p/$projectId/leads")({
  head: () => pageHead("Leads"),
  component: LeadsRoute,
});

function LeadsRoute() {
  const { projectId } = Route.useParams();
  return <LeadsPage key={projectId} projectId={projectId} />;
}
