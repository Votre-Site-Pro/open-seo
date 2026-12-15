// ACSD - client report pages built from rank tracking (trend, every keyword,
// competitors) and Google Analytics (visitors, audience, entry pages).
import type { Analytics, Slice } from "./analytics";
import type { Rankings } from "./rankings";
import type { AuditPart } from "./audit";
import {
  escapeHtml,
  GREY,
  LINE,
  ORANGE,
  pagePath,
  TEAL,
  type Change,
  type SlideKit,
  type SlideText,
} from "./slideKit";

const position = (t: SlideText, value: number | null) =>
  value === null ? t.notFound : String(value);
const moveTone = (now: number | null, before: number | null) =>
  now === null || before === null
    ? ""
    : now < before
      ? "good"
      : now > before
        ? "bad"
        : "";

// Rankings: trend over 6 months, every tracked keyword, competitors.
export function rankingSlides(kit: SlideKit, rankings: Rankings) {
  const { t, integer, decimal, percentSign, slide } = kit;
  const chartWidth = 760;
  const chartHeight = 360;
  const points = rankings.trend;
  const x = (index: number) =>
    60 +
    (points.length > 1
      ? (index / (points.length - 1)) * (chartWidth - 80)
      : (chartWidth - 80) / 2);
  const y = (share: number) => 20 + (1 - share / 100) * (chartHeight - 60);
  const line = (
    pick: (point: (typeof points)[number]) => number,
    color: string,
  ) =>
    `<polyline fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round" points="${points.map((point, index) => `${x(index)},${y(pick(point))}`).join(" ")}"/>${points.map((point, index) => `<circle cx="${x(index)}" cy="${y(pick(point))}" r="5" fill="${color}"/>`).join("")}`;
  const shortDate = new Intl.DateTimeFormat(t.locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const labelEvery = Math.max(1, Math.ceil(points.length / 7));
  const axis = [0, 25, 50, 75, 100]
    .map(
      (share) =>
        `<line x1="60" x2="${chartWidth - 20}" y1="${y(share)}" y2="${y(share)}" stroke="${LINE}"/><text x="50" y="${y(share) + 5}" text-anchor="end" font-size="13" fill="${GREY}">${share}${percentSign}</text>`,
    )
    .join("");
  const labels = points
    .map((point, index) =>
      (points.length - 1 - index) % labelEvery === 0
        ? `<text x="${x(index)}" y="${chartHeight - 12}" text-anchor="middle" font-size="13" fill="${GREY}">${shortDate.format(Date.parse(point.date))}</text>`
        : "",
    )
    .join("");
  const first = points[0]?.average ?? null;
  const averageNow = rankings.average;
  const trendSlide = slide(
    t.trendKicker,
    t.trendTitle,
    `<div style="display:flex;gap:40px;margin-top:30px"><div>
<svg width="${chartWidth}" height="${chartHeight}" viewBox="0 0 ${chartWidth} ${chartHeight}">${axis}${labels}${line((point) => point.top10, TEAL)}${line((point) => point.top3, ORANGE)}</svg>
<div style="display:flex;gap:28px;font-size:15px;margin:6px 0 0 60px"><span><b style="color:${TEAL}">■</b> ${t.inTop10}</span><span><b style="color:${ORANGE}">■</b> ${t.inTop3}</span></div></div>
<div style="flex:1;padding-top:6px">
<div class="side"><div class="k">${t.average}</div><div class="v">${averageNow === null ? "–" : String(averageNow).replace(".", decimal)}</div>${first !== null && averageNow !== null && first !== averageNow ? `<div class="s ${averageNow < first ? "good" : "bad"}">${String(first).replace(".", decimal)} → ${String(averageNow).replace(".", decimal)}</div>` : ""}</div>
<div class="side"><div class="v">${rankings.top10} / ${rankings.tracked}</div><div class="s">${t.top10}</div></div>
<div class="note" style="font-size:17px;color:${TEAL};font-weight:700">${escapeHtml(t.upDown(rankings.up, rankings.down))}</div></div></div>`,
  );

  const perPage = 9;
  const keywordSlides: string[] = [];
  for (let start = 0; start < rankings.rows.length; start += perPage) {
    const rows = rankings.rows
      .slice(start, start + perPage)
      .map((row) => {
        const path = row.url ? pagePath(row.url, t.homepage) : "–";
        return `<tr><td>${escapeHtml(row.keyword)}</td><td class="n">${row.volume === null ? "–" : integer.format(row.volume)}</td><td class="n ${moveTone(row.position, row.prev)}" style="font-weight:700">${position(t, row.position)}</td><td class="n">${row.prev === null ? "–" : position(t, row.prev)}</td><td style="font-size:13px;color:${GREY};max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(path)}</td></tr>`;
      })
      .join("");
    keywordSlides.push(
      slide(
        t.allKicker,
        t.allTitle,
        `<table class="t" style="margin-top:30px;font-size:15px"><tr><th>${t.keyword}</th><th class="n">${t.volume}</th><th class="n">${t.now}</th><th class="n">${t.before}</th><th>${t.url}</th></tr>${rows.replaceAll("<td>", '<td style="padding:9px 14px">').replaceAll('<td class="n', '<td style="padding:9px 14px" class="n')}</table>`,
      ),
    );
  }

  const competitors = rankings.competitors.length
    ? slide(
        t.compKicker,
        t.compTitle,
        `<table class="t" style="margin-top:30px;font-size:15px"><tr><th>${t.domain}</th><th>${t.visibility}</th><th class="n">${t.avgPos}</th><th class="n">${t.keywordsCount}</th></tr>${rankings.competitors
          .map((competitor) => {
            const style = competitor.isClient
              ? `color:${ORANGE};font-weight:700`
              : "";
            const max = Math.max(
              1,
              ...rankings.competitors.map((entry) => entry.visibility),
            );
            return `<tr style="${style}"><td style="padding:9px 14px">${escapeHtml(competitor.domain)}</td><td style="padding:9px 14px;width:300px"><div style="display:flex;align-items:center;gap:10px"><div style="height:12px;border-radius:6px;background:${competitor.isClient ? ORANGE : TEAL};width:${Math.max(4, Math.round((competitor.visibility / max) * 200))}px"></div>${competitor.visibility}${percentSign}</div></td><td class="n" style="padding:9px 14px">${String(competitor.averagePosition).replace(".", decimal)}</td><td class="n" style="padding:9px 14px">${integer.format(competitor.keywords)}</td></tr>`;
          })
          .join("")}</table><div class="note">${escapeHtml(t.compNote)}</div>`,
      )
    : "";
  return {
    trend: trendSlide,
    keywords: keywordSlides.join(""),
    competitors,
  };
}

// Google Analytics: all visitors, audience, entry pages.
export function analyticsSlides(kit: SlideKit, analytics: Analytics) {
  const { t, integer, percentSign, percent, slide } = kit;
  const { now, before } = analytics;
  const card = (value: string, label: string, delta: Change) =>
    `<div class="card" style="min-height:0;padding:22px 26px"><div class="big" style="font-size:42px">${value}</div><div class="label" style="margin-top:12px;font-size:17px">${escapeHtml(label)}</div>${delta ? `<div class="delta ${delta.tone}" style="padding-top:10px;font-size:15px">${escapeHtml(delta.text)}</div>` : ""}</div>`;
  const sliceRows = (slices: Slice[], name: (key: string) => string) =>
    slices
      .map((slice) => {
        const change = percent(slice.sessions, slice.prevSessions);
        return `<tr><td style="padding:10px 14px">${escapeHtml(name(slice.key))}</td><td class="n" style="padding:10px 14px">${integer.format(slice.sessions)}</td><td class="n ${change?.tone ?? ""}" style="padding:10px 14px;font-weight:700">${escapeHtml(change?.text ?? "")}</td></tr>`;
      })
      .join("");
  const visitors = slide(
    t.gaKicker,
    t.gaTitle,
    `<div style="display:flex;gap:32px;margin-top:34px">
<div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:18px">
${card(integer.format(now.users), t.gaUsers, percent(now.users, before.users))}
${card(integer.format(now.newUsers), t.gaNew, percent(now.newUsers, before.newUsers))}
${card(integer.format(now.views), t.gaViews, percent(now.views, before.views))}
${card(integer.format(now.conversions), t.gaConversions, percent(now.conversions, before.conversions))}
</div>
<div style="flex:1"><table class="t" style="font-size:16px"><tr><th>${t.source}</th><th class="n">${t.sessions}</th><th class="n">${t.change}</th></tr>${sliceRows(analytics.channels, (key) => t.channels[key] ?? key)}</table></div></div>`,
  );

  const regionNames = new Intl.DisplayNames([t.locale], { type: "region" });
  const countryName = (code: string) => {
    try {
      return regionNames.of(code) ?? code;
    } catch {
      return code;
    }
  };
  const totalCountries = Math.max(
    1,
    analytics.countries.reduce((sum, slice) => sum + slice.sessions, 0),
  );
  const countryBars = analytics.countries
    .map(
      (slice) =>
        `<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;font-size:17px"><span>${escapeHtml(countryName(slice.key))}</span><b>${integer.format(slice.sessions)}</b></div><div style="height:10px;background:#dbe9e6;border-radius:5px;margin-top:6px"><div style="height:10px;border-radius:5px;background:${TEAL};width:${Math.round((slice.sessions / totalCountries) * 100)}%"></div></div></div>`,
    )
    .join("");
  const totalDevices = Math.max(
    1,
    analytics.devices.reduce((sum, slice) => sum + slice.sessions, 0),
  );
  const deviceRows = analytics.devices
    .map(
      (slice) =>
        `<div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:12px"><span style="font-size:19px">${escapeHtml(t.deviceNames[slice.key] ?? slice.key)}</span><span style="font-size:34px;font-weight:700">${Math.round((slice.sessions / totalDevices) * 100)}${percentSign}</span></div>`,
    )
    .join("");
  const minutes = Math.floor(now.duration / 60);
  const seconds = Math.round(now.duration % 60);
  const audience = slide(
    t.audienceKicker,
    t.audienceTitle,
    `<div style="display:flex;gap:28px;margin-top:40px">
<div class="card" style="flex:1.2;min-height:360px"><div class="kicker" style="font-size:14px;margin-bottom:20px">${t.countries}</div>${countryBars}</div>
<div class="card" style="flex:1;min-height:360px"><div class="kicker" style="font-size:14px;margin-bottom:20px">${t.devices}</div>${deviceRows}</div>
<div class="dark" style="flex:1;min-height:360px"><div class="kicker" style="font-size:14px">${t.duration}</div><div style="font-size:64px;font-weight:700;margin-top:24px">${minutes ? `${minutes} min ` : ""}${seconds} s</div>${(() => {
      const change = percent(now.duration, before.duration);
      return change
        ? `<div style="font-size:18px;margin-top:16px;font-weight:700;color:${change.tone === "bad" ? ORANGE : "#b9d6d1"}">${escapeHtml(change.text)} ${escapeHtml(t.vsLast)}</div>`
        : "";
    })()}</div></div>`,
  );

  const landing = analytics.landingPages.length
    ? slide(
        t.landingKicker,
        t.landingTitle,
        `<table class="t" style="margin-top:40px"><tr><th>${t.page}</th><th class="n">${t.sessions}</th><th class="n">${t.conversions}</th><th class="n">${t.change}</th></tr>${analytics.landingPages
          .map((slice) => {
            const change = percent(slice.sessions, slice.prevSessions);
            const path = slice.key === "/" ? t.homepage : slice.key;
            return `<tr><td>${escapeHtml(path)}</td><td class="n">${integer.format(slice.sessions)}</td><td class="n">${integer.format(slice.conversions)}</td><td class="n ${change?.tone ?? ""}" style="font-weight:700">${escapeHtml(change?.text ?? "")}</td></tr>`;
          })
          .join("")}</table><div class="note">${t.landingNote}</div>`,
      )
    : "";
  return visitors + audience + landing;
}

// Website audit: health score with its trend, then the main issues.
export function auditSlides(kit: SlideKit, audit: AuditPart) {
  const { t, integer, slide } = kit;
  const scoreColor = (score: number | null) =>
    score === null
      ? TEAL
      : score >= 80
        ? "#1f7a45"
        : score >= 50
          ? ORANGE
          : "#c0392b";
  const history = audit.history.slice(-8);
  const bars = history
    .map(
      (point) =>
        `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:220px"><div style="font-size:14px;font-weight:700;margin-bottom:6px">${point.score}</div><div style="width:70%;border-radius:6px 6px 0 0;background:${scoreColor(point.score)};height:${Math.max(4, Math.round(point.score * 1.8))}px"></div><div style="font-size:12px;color:${GREY};margin-top:6px">${point.completedAt ? escapeHtml(`${point.completedAt.slice(8, 10)}/${point.completedAt.slice(5, 7)}`) : ""}</div></div>`,
    )
    .join("");
  const counts = [
    [t.auditErrors, audit.errors, "#c0392b"],
    [t.auditWarnings, audit.warnings, ORANGE],
    [t.auditPages, audit.pagesCrawled, TEAL],
  ] as const;
  const overview = slide(
    t.auditKicker,
    t.auditTitle,
    `<div style="display:flex;gap:28px;margin-top:40px">
<div class="dark" style="flex:0 0 330px;min-height:360px"><div style="font-size:96px;font-weight:700;line-height:1;color:${audit.score !== null && audit.score >= 80 ? "#7fd4a0" : ORANGE}">${audit.score ?? "–"}<span style="font-size:40px;color:#fff">/100</span></div><div style="font-size:22px;margin-top:20px;color:#b9d6d1">${t.health}</div>${audit.delta ? `<div style="font-size:18px;margin-top:14px;font-weight:700">${audit.delta > 0 ? "+" : "−"}${Math.abs(audit.delta)} ${escapeHtml(t.sinceLastAudit)}</div>` : ""}</div>
<div style="flex:1"><div style="display:flex;gap:18px">${counts
      .map(
        ([label, value, color]) =>
          `<div class="side" style="flex:1;margin:0"><div class="v" style="color:${color};margin:0">${integer.format(value)}</div><div class="s">${escapeHtml(label)}</div></div>`,
      )
      .join(
        "",
      )}</div>${history.length > 1 ? `<div style="display:flex;gap:10px;margin-top:22px;padding:0 6px;border-bottom:1px solid ${LINE}">${bars}</div>` : ""}</div></div>`,
  );
  const issues = audit.issues.length
    ? slide(
        t.issuesKicker,
        t.issuesTitle,
        `<table class="t" style="margin-top:30px;font-size:15px"><tr><th>${t.issue}</th><th>${t.severity}</th><th class="n">${t.pagesAffected}</th></tr>${audit.issues
          .map(
            (issue) =>
              `<tr><td style="padding:9px 14px">${escapeHtml(issue.title)}</td><td style="padding:9px 14px;font-weight:700;color:${issue.severity === "critical" ? "#c0392b" : ORANGE}">${issue.severity === "critical" ? t.critical : t.warning}</td><td class="n" style="padding:9px 14px">${integer.format(issue.pages)}</td></tr>`,
          )
          .join("")}</table><div class="note">${t.issuesNote}</div>`,
      )
    : "";
  return { audit: overview, issues };
}
