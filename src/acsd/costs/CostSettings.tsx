import { sort } from "remeda";
// ACSD - Settings > DataForSEO costs: what each client's research and tracking
// cost this month, so pricing covers it. Password mode only.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Row, Section } from "@/client/features/settings/optic/layout";
import { getClientAuthMode } from "@/lib/auth-mode";
import { creditFeatureLabel } from "@/shared/billing-credit-features";
import { getProviderCosts } from "./functions";

function monthKey(offset: number) {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - offset);
  return date.toISOString().slice(0, 7);
}

const usd = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function CostSettings() {
  if (getClientAuthMode() !== "password") return null;
  return <Costs />;
}

function Costs() {
  const [offset, setOffset] = useState(0);
  const month = monthKey(offset);
  const costs = useQuery({
    queryKey: ["acsd-provider-costs", month],
    queryFn: () => getProviderCosts({ data: { month } }),
  });
  const total = (costs.data ?? []).reduce((sum, row) => sum + row.costUsd, 0);

  return (
    <Section
      title="DataForSEO costs"
      description="What each client's research and tracking cost in DataForSEO fees, per month. Counted from 4 December 2026."
    >
      <Row
        label={
          <select
            aria-label="Month"
            value={offset}
            onChange={(event) => setOffset(Number(event.target.value))}
            className="rounded border bg-transparent px-2 py-1"
          >
            {[0, 1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {monthKey(value)}
              </option>
            ))}
          </select>
        }
        description={costs.isPending ? "Loading…" : `Total ${usd(total)}`}
      >
        {null}
      </Row>
      {(costs.data ?? []).map((row) => (
        <Row
          key={row.name}
          label={row.name}
          description={sort(Object.entries(row.features), (a, b) => b[1] - a[1])
            .map(
              ([feature, cost]) =>
                `${creditFeatureLabel(feature)} ${usd(cost)}`,
            )
            .join(" · ")}
        >
          <span className="font-medium tabular-nums">{usd(row.costUsd)}</span>
          <span className="ml-2 text-sm opacity-60">{row.calls} calls</span>
        </Row>
      ))}
      {costs.data && costs.data.length === 0 ? (
        <Row
          label="No DataForSEO spend recorded for this month."
          description={undefined}
        >
          {null}
        </Row>
      ) : null}
    </Section>
  );
}
