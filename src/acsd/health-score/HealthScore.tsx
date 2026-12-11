// ACSD - Website health score panel on the Site Audit page (SE Ranking style).
import { useQuery } from "@tanstack/react-query";
import { fmtInt } from "@/client/components/optic";
import { getAcsdAuditHealth } from "./functions";
import type { AuditHealth } from "./service";

const BAND_COLOR = {
  poor: "var(--o-bad)",
  fair: "var(--o-warn)",
  good: "var(--o-good)",
} as const;

const BAND_WORD = { poor: "Poor", fair: "Needs work", good: "Good" } as const;

export function HealthScore({
  projectId,
  auditId,
}: {
  projectId: string;
  auditId: string;
}) {
  const health = useQuery({
    queryKey: ["acsd-audit-health", projectId, auditId],
    queryFn: () => getAcsdAuditHealth({ data: { projectId, auditId } }),
  });
  if (!health.data || health.data.score == null || !health.data.band)
    return null;
  return <Panel health={health.data} />;
}

function Panel({ health }: { health: AuditHealth }) {
  const band = health.band ?? "poor";
  const color = BAND_COLOR[band];
  return (
    <section
      className="o-panel o-thick o-cast flex flex-wrap items-center gap-x-8 gap-y-4 p-4"
      aria-label="Website health score"
    >
      <Gauge score={health.score ?? 0} color={color} />
      <div className="min-w-0 space-y-1">
        <h2 className="text-sm font-semibold">Website health score</h2>
        <p className="text-sm" style={{ color }}>
          {BAND_WORD[band]}
          {health.delta != null ? (
            <span className="ml-2" style={{ color: "var(--o-ink-3)" }}>
              {health.delta === 0
                ? "No change since the previous audit"
                : `${health.delta > 0 ? "▲ +" : "▼ "}${health.delta} since the previous audit`}
            </span>
          ) : null}
        </p>
        <Trend history={health.history} color={color} />
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <Count label="Errors" value={health.errors} color="var(--o-bad)" />
        <Count label="Warnings" value={health.warnings} color="var(--o-warn)" />
        <Count label="Notices" value={health.notices} color="var(--o-info)" />
        <Count label="Pages crawled" value={health.pagesCrawled} />
      </dl>
    </section>
  );
}

/** Half-circle gauge, 0 on the left, 100 on the right. */
function Gauge({ score, color }: { score: number; color: string }) {
  const radius = 52;
  const length = Math.PI * radius;
  const arc = `M 8 64 A ${radius} ${radius} 0 0 1 112 64`;
  return (
    <svg
      width="120"
      height="76"
      viewBox="0 0 120 76"
      role="img"
      aria-label={`Health score ${score} out of 100`}
    >
      <path
        d={arc}
        fill="none"
        stroke="var(--o-line)"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d={arc}
        fill="none"
        stroke={color}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${(length * score) / 100} ${length}`}
      />
      <text
        x="60"
        y="62"
        textAnchor="middle"
        fontSize="28"
        fontWeight="700"
        fill="var(--o-ink)"
      >
        {score}
      </text>
      <text
        x="60"
        y="75"
        textAnchor="middle"
        fontSize="10"
        fill="var(--o-ink-3)"
      >
        / 100
      </text>
    </svg>
  );
}

function Trend({
  history,
  color,
}: {
  history: AuditHealth["history"];
  color: string;
}) {
  if (history.length < 2) return null;
  const width = 160;
  const height = 36;
  const pad = 4;
  const step = (width - 2 * pad) / (history.length - 1);
  const points = history.map((entry, index) => ({
    x: pad + index * step,
    y: pad + (1 - entry.score / 100) * (height - 2 * pad),
  }));
  return (
    <div className="flex items-center gap-2 pt-1">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Score over the last ${history.length} audits: ${history.map((entry) => entry.score).join(", ")}`}
        style={{ border: "1px solid var(--o-line)", borderRadius: 6 }}
      >
        <polyline
          points={points.map((point) => `${point.x},${point.y}`).join(" ")}
          fill="none"
          stroke={color}
          strokeWidth="2"
        />
        {points.map((point, index) => (
          <circle key={index} cx={point.x} cy={point.y} r="2.5" fill={color} />
        ))}
      </svg>
      <span className="text-xs" style={{ color: "var(--o-ink-3)" }}>
        Last {history.length} audits
      </span>
    </div>
  );
}

function Count({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div>
      <dt className="text-xs" style={{ color: "var(--o-ink-3)" }}>
        {label}
      </dt>
      <dd className="text-xl font-semibold tabular-nums" style={{ color }}>
        {fmtInt(value)}
      </dd>
    </div>
  );
}
