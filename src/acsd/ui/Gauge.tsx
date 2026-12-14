// ACSD - 0-100 half-circle gauge shared by our score panels.
/** Half-circle gauge, 0 on the left, 100 on the right. */
export function Gauge({
  score,
  color,
  label,
}: {
  score: number;
  color: string;
  label: string;
}) {
  const radius = 52;
  const length = Math.PI * radius;
  const arc = `M 8 64 A ${radius} ${radius} 0 0 1 112 64`;
  return (
    <svg
      width="120"
      height="76"
      viewBox="0 0 120 76"
      role="img"
      aria-label={`${label} ${score} out of 100`}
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
