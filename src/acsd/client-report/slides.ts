// ACSD - the monthly report as landscape pages in the Votre Site Pro deck
// style (cover with the knot pattern, orange kicker, big headline, mint cards,
// teal summary box, footer with page number). The web version shows it and
// the client saves it as PDF from the browser.
import type { ProjectMonth, Rankings, TopRow } from "./content";
import type { ReportMonth } from "./month";
import { CLIENT_SPACE_URL, monthLabel, type ReportLanguage } from "./render";

const TEAL = "#214040";
const ORANGE = "#F26A2E";
const MINT = "#EEF6F5";
const LINE = "#d6e5e2";
const GREY = "#5f6b6b";

const TEXT = {
  fr: {
    locale: "fr-BE",
    kicker: "RAPPORT SEO MENSUEL",
    subtitle: (month: string) => `Vos résultats sur Google en ${month}`,
    prepared: (month: string) =>
      `${month[0].toUpperCase()}${month.slice(1)}, préparé par Votre Site Pro`,
    footer: (client: string, month: string) =>
      `Rapport SEO, ${client}, ${month}`,
    summaryKicker: "SYNTHÈSE",
    summaryTitle: (month: string) => `Les chiffres de ${month}`,
    visits: "visites depuis Google",
    seen: "apparitions dans les résultats Google",
    position: "position moyenne dans Google",
    leads: "demandes reçues via le site",
    vsLast: "par rapport au mois précédent",
    better: "mieux",
    worse: "moins bien",
    same: "stable",
    newText: "nouveau",
    inShort: "En résumé :",
    summary: (clicks: string, change: string | null, top: string | null) =>
      `${clicks} personnes sont arrivées sur votre site depuis Google${change ? `, ${change} par rapport au mois précédent` : ""}.${top ? ` La page la plus visitée : ${top}.` : ""}`,
    trafficKicker: "TRAFIC",
    trafficTitle: "Vos visites depuis Google, jour par jour",
    bestDay: "MEILLEUR JOUR",
    perDay: "MOYENNE PAR JOUR",
    visitsShort: "visites",
    pagesKicker: "VOS PAGES",
    pagesTitle: "Les pages qui attirent le plus de visiteurs",
    page: "Page",
    change: "Évolution",
    homepage: "Page d'accueil",
    pagesNote:
      "Visites depuis Google sur le mois, comparées au mois précédent.",
    queriesKicker: "RECHERCHES",
    queriesTitle: "Ce que les gens tapent sur Google pour vous trouver",
    query: "Recherche tapée sur Google",
    queriesNote:
      "Les recherches qui ont amené le plus de visiteurs sur votre site ce mois-ci.",
    ranksKicker: "POSITIONS",
    ranksTitle: "Où vous apparaissez sur vos mots-clés",
    keyword: "Mot-clé suivi",
    now: "Position",
    before: "Mois précédent",
    notFound: "hors top 20",
    top3: "dans le top 3",
    top10: "dans le top 10",
    upDown: (up: number, down: number) =>
      `${up} en hausse, ${down} en baisse ce mois-ci`,
    healthKicker: "LA SUITE",
    healthTitle: "Santé du site et vos prochaines étapes",
    health: "Santé technique du site",
    healthNote:
      "Score de notre dernier audit technique, sur 100. Au-dessus de 80, le site est en bonne forme.",
    space: "Votre espace client",
    spaceNote:
      "Retrouvez vos rapports, factures et demandes, et contactez-nous à tout moment.",
    question: "Une question sur ce rapport ?",
    questionNote: "Répondez simplement à l'e-mail qui accompagne ce rapport.",
    thanks: "MERCI",
    coffee: "On en discute autour d’un café ?",
  },
  en: {
    locale: "en-GB",
    kicker: "MONTHLY SEO REPORT",
    subtitle: (month: string) => `Your results on Google in ${month}`,
    prepared: (month: string) => `${month}, prepared by Votre Site Pro`,
    footer: (client: string, month: string) =>
      `SEO report, ${client}, ${month}`,
    summaryKicker: "SUMMARY",
    summaryTitle: (month: string) => `The numbers for ${month}`,
    visits: "visits from Google",
    seen: "times seen in Google results",
    position: "average position in Google",
    leads: "enquiries received through the site",
    vsLast: "compared with the month before",
    better: "better",
    worse: "worse",
    same: "steady",
    newText: "new",
    inShort: "In short:",
    summary: (clicks: string, change: string | null, top: string | null) =>
      `${clicks} people came to your website from Google${change ? `, ${change} on the month before` : ""}.${top ? ` Most visited page: ${top}.` : ""}`,
    trafficKicker: "TRAFFIC",
    trafficTitle: "Your visits from Google, day by day",
    bestDay: "BEST DAY",
    perDay: "AVERAGE PER DAY",
    visitsShort: "visits",
    pagesKicker: "YOUR PAGES",
    pagesTitle: "The pages that attract the most visitors",
    page: "Page",
    change: "Change",
    homepage: "Home page",
    pagesNote:
      "Visits from Google over the month, compared with the month before.",
    queriesKicker: "SEARCHES",
    queriesTitle: "What people type into Google to find you",
    query: "Search typed into Google",
    queriesNote: "The searches that brought the most visitors this month.",
    ranksKicker: "POSITIONS",
    ranksTitle: "Where you appear for your keywords",
    keyword: "Tracked keyword",
    now: "Position",
    before: "Month before",
    notFound: "not in top 20",
    top3: "in the top 3",
    top10: "in the top 10",
    upDown: (up: number, down: number) => `${up} up, ${down} down this month`,
    healthKicker: "NEXT",
    healthTitle: "Site health and your next steps",
    health: "Technical health of the site",
    healthNote:
      "Score from our latest technical audit, out of 100. Above 80 the site is in good shape.",
    space: "Your client area",
    spaceNote:
      "Find your reports, invoices and requests, and contact us at any time.",
    question: "A question about this report?",
    questionNote: "Just reply to the e-mail that came with this report.",
    thanks: "THANK YOU",
    coffee: "Shall we talk it over a coffee?",
  },
} as const;

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function pagePath(url: string, homepage: string) {
  try {
    const path = decodeURI(new URL(url).pathname);
    return path === "/" ? homepage : path;
  } catch {
    return url;
  }
}

// The contact on the last page, as in the Votre Site Pro decks.
const CONTACT = [
  "Pedro Soares, Votre Site Pro",
  "pedro@votresitepro.be",
  "0474 06 04 04",
  "votresitepro.be",
];

const CSS = `
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#e6ecec;font-family:Gabarito,Montserrat,Helvetica,Arial,sans-serif;color:${TEAL}}
.slide{position:relative;width:13.333in;height:7.5in;margin:24px auto;background:#fff;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.12)}
.pad{position:absolute;inset:0;padding:60px 60px 0}
.kicker{font-size:15px;letter-spacing:.16em;font-weight:700;color:${ORANGE}}
h2{font-size:38px;line-height:1.15;font-weight:700;margin:12px 0 0}
.foot{position:absolute;left:60px;right:60px;bottom:28px;display:flex;align-items:center;justify-content:space-between;font-size:13px;color:${GREY}}
.foot img{width:30px;height:30px;margin-right:10px;vertical-align:middle}
.cards{display:flex;gap:28px;margin-top:56px}
.card{flex:1;background:${MINT};border-radius:12px;padding:30px 34px;min-height:250px;display:flex;flex-direction:column}
.big{font-size:56px;font-weight:700;line-height:1}
.label{font-size:19px;margin-top:22px;line-height:1.3}
.delta{margin-top:auto;padding-top:24px;font-size:18px;font-weight:700}
.good{color:${TEAL}}.bad{color:${ORANGE}}.flat{color:${GREY}}
.box{margin-top:32px;background:${TEAL};color:#fff;border-radius:12px;padding:26px 34px;font-size:21px;line-height:1.4}
.box b{color:${ORANGE}}
table.t{border-collapse:collapse;width:100%;font-size:17px}
.t th{background:${TEAL};color:#fff;text-align:left;font-weight:700;padding:15px 14px;border:1px solid ${LINE}}
.t td{padding:14px;border:1px solid ${LINE}}
.t td.n,.t th.n{text-align:right;white-space:nowrap}
.note{font-size:15px;color:${GREY};margin-top:18px}
.side{background:${MINT};border-radius:12px;padding:24px 30px;margin-bottom:22px}
.side .k{font-size:14px;letter-spacing:.14em;font-weight:700}
.side .v{font-size:40px;font-weight:700;margin-top:10px}
.side .s{font-size:17px;margin-top:6px;font-weight:700}
.dark{background:${TEAL};color:#fff;border-radius:12px;padding:34px}
.cta{display:inline-block;margin-top:22px;padding:14px 26px;background:${ORANGE};color:#fff;border-radius:10px;text-decoration:none;font-weight:700;font-size:18px}
@page{size:13.333in 7.5in;margin:0}
@media print{body{background:#fff}.slide{margin:0;box-shadow:none;break-after:page}.slide:last-of-type{break-after:auto}.no-print{display:none}}
`;

export function renderClientReportSlides(input: {
  month: ReportMonth;
  data: ProjectMonth;
  language: ReportLanguage;
  baseUrl: string;
  clientLogoUrl: string | null;
  clientName: string;
  printLabel: string;
}) {
  const { data, language, baseUrl } = input;
  const t = TEXT[language];
  const integer = new Intl.NumberFormat(t.locale);
  const decimal = language === "fr" ? "," : ".";
  const percentSign = language === "fr" ? " %" : "%";
  const month = monthLabel(input.month, language);
  const client = escapeHtml(input.clientName);
  let pageNumber = 1;

  const percent = (now: number, before: number) => {
    if (before === 0) return now > 0 ? { text: t.newText, tone: "flat" } : null;
    const change = Math.round(((now - before) / before) * 100);
    if (change === 0) return { text: t.same, tone: "flat" };
    return {
      text: `${change > 0 ? "+" : "−"}${Math.abs(change)}${percentSign}`,
      tone: change > 0 ? "good" : "bad",
    };
  };

  const slide = (kicker: string, title: string, body: string) => {
    pageNumber++;
    return `<section class="slide"><div class="pad">
<div class="kicker">${escapeHtml(kicker)}</div><h2>${escapeHtml(title)}</h2>${body}</div>
<div class="foot"><span><img src="${baseUrl}/vsp-report-icon.png" alt="">${escapeHtml(t.footer(input.clientName, month))}</span><span>${pageNumber}</span></div></section>`;
  };

  // Cover
  const clientLogo = input.clientLogoUrl
    ? `<div style="display:inline-block;background:#fff;border-radius:12px;padding:14px 20px"><img src="${escapeHtml(input.clientLogoUrl)}" alt="${client}" style="display:block;max-height:64px;max-width:260px"></div>`
    : "";
  const cover = `<section class="slide" style="background:${TEAL};color:#fff">
<div style="position:absolute;left:70px;top:66px"><img src="${baseUrl}/vsp-email-logo.png" alt="Votre Site Pro" style="height:62px"></div>
<div style="position:absolute;left:70px;top:250px;width:720px">
<div class="kicker" style="letter-spacing:.22em">${t.kicker}</div>
<div style="font-size:66px;font-weight:700;line-height:1.08;margin-top:20px">${client}</div>
<div style="font-size:30px;color:#b9d6d1;margin-top:22px">${escapeHtml(t.subtitle(month))}</div>
<div style="margin-top:34px">${clientLogo}</div></div>
<div style="position:absolute;left:70px;bottom:62px;font-size:19px">${escapeHtml(t.prepared(month))}</div>
<img src="${baseUrl}/vsp-report-pattern.jpg" alt="" style="position:absolute;right:0;top:0;width:470px;height:100%;object-fit:cover"></section>`;

  // Summary
  const delta = (
    value: { text: string; tone: string } | null,
    better?: boolean,
  ) =>
    value
      ? `<div class="delta ${value.tone}">${escapeHtml(value.text)} ${value.tone === "flat" ? "" : escapeHtml(better === false ? "" : t.vsLast)}</div>`
      : "";
  const positionChange = (() => {
    if (!data.positionPrev) return null;
    const change = Math.round((data.positionPrev - data.position) * 10) / 10;
    if (change === 0) return { text: t.same, tone: "flat" };
    return {
      text: `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1).replace(".", decimal)} (${change > 0 ? t.better : t.worse})`,
      tone: change > 0 ? "good" : "bad",
    };
  })();
  const cards = [
    `<div class="card"><div class="big">${integer.format(data.clicks)}</div><div class="label">${t.visits}</div>${delta(percent(data.clicks, data.clicksPrev))}</div>`,
    `<div class="card"><div class="big">${integer.format(data.impressions)}</div><div class="label">${t.seen}</div>${delta(percent(data.impressions, data.impressionsPrev))}</div>`,
    `<div class="card"><div class="big">${data.position.toFixed(1).replace(".", decimal)}</div><div class="label">${t.position}</div>${positionChange ? `<div class="delta ${positionChange.tone}">${escapeHtml(positionChange.text)}</div>` : ""}</div>`,
    data.leads || data.leadsPrev
      ? `<div class="card"><div class="big">${integer.format(data.leads)}</div><div class="label">${t.leads}</div>${delta(percent(data.leads, data.leadsPrev))}</div>`
      : "",
  ].join("");
  const clickChange = percent(data.clicks, data.clicksPrev);
  const topPage = data.pages[0]
    ? pagePath(data.pages[0].key, t.homepage.toLowerCase())
    : null;
  const summary = slide(
    t.summaryKicker,
    t.summaryTitle(month),
    `<div class="cards">${cards}</div>
<div class="box"><b>${escapeHtml(t.inShort)}</b> ${escapeHtml(t.summary(integer.format(data.clicks), clickChange && clickChange.tone !== "flat" ? clickChange.text : null, topPage))}</div>`,
  );

  // Traffic chart
  const width = 780;
  const height = 380;
  const max = Math.max(1, ...data.days.map((day) => day.clicks));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const barWidth = (width - 50) / data.days.length;
  const dayFormat = new Intl.DateTimeFormat(t.locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((share) => {
      const y = height - 30 - share * (height - 50);
      return `<line x1="50" x2="${width}" y1="${y}" y2="${y}" stroke="${LINE}"/><text x="42" y="${y + 5}" text-anchor="end" font-size="13" fill="${GREY}">${integer.format(Math.round(top * share))}</text>`;
    })
    .join("");
  const bars = data.days
    .map((day, index) => {
      const barHeight = (day.clicks / top) * (height - 50);
      const x = 50 + index * barWidth + barWidth * 0.18;
      const label =
        index % 5 === 0
          ? `<text x="${x + barWidth * 0.32}" y="${height - 8}" text-anchor="middle" font-size="13" fill="${GREY}">${dayFormat.format(Date.parse(day.date))}</text>`
          : "";
      return `<rect x="${x}" y="${height - 30 - barHeight}" width="${barWidth * 0.64}" height="${barHeight}" fill="${TEAL}" rx="2"/>${label}`;
    })
    .join("");
  const best = data.days.reduce(
    (winner, day) => (day.clicks > winner.clicks ? day : winner),
    data.days[0] ?? { date: input.month.range.startDate, clicks: 0 },
  );
  const longDay = new Intl.DateTimeFormat(t.locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const traffic = slide(
    t.trafficKicker,
    t.trafficTitle,
    `<div style="display:flex;gap:40px;margin-top:40px">
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="font-family:inherit">${grid}${bars}</svg>
<div style="flex:1;padding-top:10px">
<div class="side"><div class="k">${t.bestDay}</div><div class="v">${integer.format(best.clicks)}</div><div class="s">${t.visitsShort}, ${escapeHtml(longDay.format(Date.parse(best.date)))}</div></div>
<div class="side"><div class="k" style="color:${ORANGE}">${t.perDay}</div><div class="v">${integer.format(Math.round(data.clicks / Math.max(1, data.days.length)))}</div><div class="s">${t.visitsShort}</div></div>
</div></div>`,
  );

  const changeCell = (row: TopRow) => {
    const value = percent(row.clicks, row.prevClicks);
    return value
      ? `<td class="n ${value.tone}" style="font-weight:700">${escapeHtml(value.text)}</td>`
      : `<td class="n"></td>`;
  };
  const topTable = (
    head: string,
    rows: TopRow[],
    label: (row: TopRow) => string,
  ) =>
    `<table class="t" style="margin-top:44px"><tr><th>${escapeHtml(head)}</th><th class="n">${escapeHtml(t.visitsShort[0].toUpperCase() + t.visitsShort.slice(1))}</th><th class="n">${t.change}</th></tr>${rows
      .map(
        (row) =>
          `<tr><td>${escapeHtml(label(row))}</td><td class="n">${integer.format(row.clicks)}</td>${changeCell(row)}</tr>`,
      )
      .join("")}</table>`;

  const pages = data.pages.length
    ? slide(
        t.pagesKicker,
        t.pagesTitle,
        `${topTable(t.page, data.pages, (row) => pagePath(row.key, t.homepage))}<div class="note">${t.pagesNote}</div>`,
      )
    : "";
  const queries = data.queries.length
    ? slide(
        t.queriesKicker,
        t.queriesTitle,
        `${topTable(t.query, data.queries, (row) => row.key)}<div class="note">${t.queriesNote}</div>`,
      )
    : "";

  const ranks = data.rankings ? rankingsSlide(data.rankings) : "";
  function rankingsSlide(rankings: Rankings) {
    const position = (value: number | null) =>
      value === null ? t.notFound : String(value);
    const rows = rankings.rows
      .map((row) => {
        const moved =
          row.prev === null || row.position === null
            ? ""
            : row.position < row.prev
              ? "good"
              : row.position > row.prev
                ? "bad"
                : "";
        return `<tr><td>${escapeHtml(row.keyword)}</td><td class="n ${moved}" style="font-weight:700">${position(row.position)}</td><td class="n">${row.prev === null ? "–" : position(row.prev)}</td></tr>`;
      })
      .join("");
    return slide(
      t.ranksKicker,
      t.ranksTitle,
      `<div style="display:flex;gap:40px;margin-top:40px"><div style="flex:1.7"><table class="t" style="font-size:15px"><tr><th>${t.keyword}</th><th class="n">${t.now}</th><th class="n">${t.before}</th></tr>${rows}</table></div>
<div style="flex:1"><div class="side"><div class="v">${rankings.top3} / ${rankings.tracked}</div><div class="s">${t.top3}</div></div>
<div class="side"><div class="v">${rankings.top10} / ${rankings.tracked}</div><div class="s">${t.top10}</div></div>
<div class="note" style="font-size:17px;color:${TEAL}">${escapeHtml(t.upDown(rankings.up, rankings.down))}</div></div></div>`,
    );
  }

  const healthColor =
    data.healthScore === null
      ? TEAL
      : data.healthScore >= 80
        ? "#7fd4a0"
        : data.healthScore >= 50
          ? ORANGE
          : "#ff8a7a";
  const closing = slide(
    t.healthKicker,
    t.healthTitle,
    `<div style="display:flex;gap:28px;margin-top:48px">
${data.healthScore === null ? "" : `<div class="dark" style="flex:1;min-height:330px"><div style="font-size:96px;font-weight:700;line-height:1;color:${healthColor}">${data.healthScore}<span style="font-size:40px;color:#fff">/100</span></div><div style="font-size:24px;margin-top:24px;color:#b9d6d1">${t.health}</div><div style="font-size:18px;margin-top:22px;line-height:1.45">${t.healthNote}</div></div>`}
<div class="card" style="flex:1;min-height:330px"><div style="font-size:28px;font-weight:700">${t.space}</div><div class="label">${t.spaceNote}</div><div><a class="cta" href="${CLIENT_SPACE_URL}">${CLIENT_SPACE_URL.replace("https://", "")}</a></div>
<div style="margin-top:auto;font-size:19px;font-weight:700;padding-top:26px">${t.question}</div><div style="font-size:17px;margin-top:6px">${t.questionNote}</div></div>
</div>`,
  );

  const thanks = `<section class="slide" style="background:${TEAL};color:#fff">
<div style="position:absolute;left:70px;top:66px"><img src="${baseUrl}/vsp-email-logo.png" alt="Votre Site Pro" style="height:52px"></div>
<div style="position:absolute;left:70px;top:208px;width:700px">
<div class="kicker" style="letter-spacing:.2em">${t.thanks}</div>
<div style="font-size:40px;font-weight:700;line-height:1.15;margin-top:14px">${escapeHtml(t.coffee)}</div></div>
<div style="position:absolute;left:70px;top:430px;font-size:19px;line-height:1.6;color:#d6e5e2"><div style="font-weight:700;color:#fff">${CONTACT[0]}</div>${CONTACT.slice(1).join("<br>")}</div>
<img src="${baseUrl}/vsp-report-pattern.jpg" alt="" style="position:absolute;right:0;top:0;width:400px;height:100%;object-fit:cover"></section>`;

  const printBar = `<div class="no-print" style="text-align:center;padding:20px 0 0"><button onclick="window.print()" style="padding:12px 24px;border:0;border-radius:10px;background:${TEAL};color:#fff;font-weight:700;font-size:15px;cursor:pointer;font-family:inherit">${escapeHtml(input.printLabel)}</button></div>`;

  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(t.footer(input.clientName, month))}</title>
<link href="https://fonts.googleapis.com/css2?family=Gabarito:wght@400;700&display=swap" rel="stylesheet"><style>${CSS}</style></head>
<body>${printBar}${cover}${summary}${traffic}${pages}${queries}${ranks}${closing}${thanks}<div class="no-print" style="height:24px"></div></body></html>`;
}
