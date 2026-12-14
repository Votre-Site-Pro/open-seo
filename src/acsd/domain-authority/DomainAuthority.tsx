// ACSD - Domain authority panel on Domain Overview (DataForSEO backlinks rank, 0-100).
// Same query and cache as the Backlinks page, so opening Backlinks after is free.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { fmtInt } from "@/client/components/optic";
import { Gauge } from "@/acsd/ui/Gauge";
import { getBacklinksOverview } from "@/serverFunctions/backlinks";
import type { ResearchScope } from "@/shared/researchScope";
import { DEFAULT_BACKLINKS_SPAM_THRESHOLD } from "@/types/schemas/backlinks";

// DataForSEO authority runs lower than Moz DA: most small business sites sit under 30.
const BANDS = { fair: 20, good: 40 };

function bandOf(rank: number) {
  if (rank >= BANDS.good) return { word: "Strong", color: "var(--o-good)" };
  if (rank >= BANDS.fair) return { word: "Average", color: "var(--o-warn)" };
  return { word: "Weak", color: "var(--o-bad)" };
}

export function DomainAuthority({
  projectId,
  target,
  scope,
}: {
  projectId: string;
  target: string;
  scope: ResearchScope;
}) {
  const query = useQuery({
    queryKey: ["backlinksOverview", projectId, scope, target],
    staleTime: 5 * 60_000,
    queryFn: () => getBacklinksOverview({ data: { projectId, target, scope } }),
  });
  if (query.isPending)
    return (
      <section className="o-panel o-thick o-cast p-4 text-sm opacity-70">
        Loading domain authority…
      </section>
    );
  if (!query.data || query.data.summary.rank == null) return null;

  const { summary, trends } = query.data;
  const rank = Math.round(summary.rank ?? 0);
  const band = bandOf(rank);
  const history = trends
    .map((row) => row.rank)
    .filter((value): value is number => value != null);
  const delta =
    history.length >= 2
      ? Math.round(history[history.length - 1] - history[0])
      : null;

  return (
    <section
      className="o-panel o-thick o-cast flex flex-wrap items-center gap-x-8 gap-y-4 p-4"
      aria-label="Domain authority"
    >
      <Gauge score={rank} color={band.color} label="Domain authority" />
      <div className="min-w-0 space-y-1">
        <h2 className="text-sm font-semibold">Domain authority</h2>
        <p className="text-sm" style={{ color: band.color }}>
          {band.word}
          {delta != null ? (
            <span className="ml-2" style={{ color: "var(--o-ink-3)" }}>
              {delta === 0
                ? "No change in 12 months"
                : `${delta > 0 ? "▲ +" : "▼ "}${delta} in 12 months`}
            </span>
          ) : null}
        </p>
        <p className="text-xs" style={{ color: "var(--o-ink-3)" }}>
          DataForSEO score from the links pointing to the site (not Moz DA).
        </p>
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <Count label="Referring domains" value={summary.referringDomains} />
        <Count label="Backlinks" value={summary.backlinks} />
        <Count
          label="Link spam score"
          value={summary.backlinksSpamScore}
          color={
            (summary.backlinksSpamScore ?? 0) >=
            DEFAULT_BACKLINKS_SPAM_THRESHOLD
              ? "var(--o-bad)"
              : undefined
          }
        />
        {summary.newReferringDomains != null ? (
          <Count
            label="New / lost domains"
            value={summary.newReferringDomains}
            extra={summary.lostReferringDomains}
          />
        ) : null}
      </dl>
      <Link
        to="/p/$projectId/backlinks"
        params={{ projectId }}
        search={{ target, scope }}
        className="ml-auto text-sm underline"
      >
        See backlinks
      </Link>
    </section>
  );
}

function Count({
  label,
  value,
  extra,
  color,
}: {
  label: string;
  value: number | null;
  extra?: number | null;
  color?: string;
}) {
  return (
    <div>
      <dt className="text-xs" style={{ color: "var(--o-ink-3)" }}>
        {label}
      </dt>
      <dd className="text-xl font-semibold tabular-nums" style={{ color }}>
        {value == null ? "–" : fmtInt(Math.round(value))}
        {extra != null ? (
          <span style={{ color: "var(--o-ink-3)" }}> / {fmtInt(extra)}</span>
        ) : null}
      </dd>
    </div>
  );
}
