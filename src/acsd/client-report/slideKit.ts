// ACSD - shared pieces of the client report pages: brand colours, the French
// and English text, and helpers the page sections use.
import type { PeriodWords } from "./period";
export const TEAL = "#214040";
export const ORANGE = "#F26A2E";
export const MINT = "#EEF6F5";
export const LINE = "#d6e5e2";
export const GREY = "#5f6b6b";

export const SLIDE_TEXT = {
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
    gaKicker: "VOS VISITEURS",
    gaTitle: "Tous vos visiteurs, d’où qu’ils viennent",
    gaUsers: "visiteurs",
    gaNew: "nouveaux visiteurs",
    gaViews: "pages vues",
    gaConversions: "conversions (demandes, appels…)",
    source: "D’où ils viennent",
    sessions: "Visites",
    audienceKicker: "AUDIENCE",
    audienceTitle: "Qui sont vos visiteurs",
    countries: "PAYS",
    devices: "APPAREILS",
    duration: "TEMPS MOYEN PAR VISITE",
    landingKicker: "PAGES D’ENTRÉE",
    landingTitle: "Les pages par lesquelles on entre sur votre site",
    conversions: "Conversions",
    landingNote:
      "Toutes sources confondues (Google, accès direct, réseaux sociaux…).",
    trendKicker: "POSITIONS",
    trendTitle: "Vos positions sur Google, sur 6 mois",
    inTop3: "% des mots-clés dans le top 3",
    inTop10: "% des mots-clés dans le top 10",
    average: "POSITION MOYENNE",
    allKicker: "MOTS-CLÉS",
    allTitle: "Tous vos mots-clés suivis",
    volume: "Recherches / mois",
    url: "Page qui apparaît",
    compKicker: "CONCURRENTS",
    compTitle: "Qui apparaît sur les mêmes recherches que vous",
    domain: "Site",
    visibility: "Visibilité",
    avgPos: "Position moyenne",
    keywordsCount: "Mots-clés",
    compNote:
      "Sites présents dans Google sur vos mots-clés suivis. Votre site est en orange.",
    channels: {
      "Organic Search": "Google (naturel)",
      Direct: "Accès direct",
      Referral: "Autres sites",
      "Organic Social": "Réseaux sociaux",
      "Paid Search": "Annonces Google",
      "Paid Social": "Réseaux sociaux (payant)",
      Email: "E-mail",
      Display: "Bannières",
      "Organic Maps": "Google Maps",
      "Organic Shopping": "Google Shopping",
      Unassigned: "Non attribué",
    } as Record<string, string>,
    deviceNames: {
      desktop: "Ordinateur",
      mobile: "Mobile",
      tablet: "Tablette",
    } as Record<string, string>,
    auditKicker: "SANTÉ DU SITE",
    auditTitle: "L’état technique de votre site",
    auditErrors: "erreurs",
    auditWarnings: "avertissements",
    auditPages: "pages analysées",
    sinceLastAudit: "depuis l’audit précédent",
    issuesKicker: "À CORRIGER",
    issuesTitle: "Les problèmes techniques principaux",
    issue: "Problème",
    severity: "Gravité",
    pagesAffected: "Pages touchées",
    critical: "Erreur",
    warning: "Avertissement",
    issuesNote: "Issu de notre dernier audit technique du site.",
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
    gaKicker: "YOUR VISITORS",
    gaTitle: "All your visitors, wherever they come from",
    gaUsers: "visitors",
    gaNew: "new visitors",
    gaViews: "pages viewed",
    gaConversions: "conversions (enquiries, calls…)",
    source: "Where they come from",
    sessions: "Visits",
    audienceKicker: "AUDIENCE",
    audienceTitle: "Who your visitors are",
    countries: "COUNTRIES",
    devices: "DEVICES",
    duration: "AVERAGE TIME PER VISIT",
    landingKicker: "ENTRY PAGES",
    landingTitle: "The pages people enter your site through",
    conversions: "Conversions",
    landingNote: "All sources (Google, direct, social media…).",
    trendKicker: "POSITIONS",
    trendTitle: "Your positions on Google over 6 months",
    inTop3: "% of keywords in the top 3",
    inTop10: "% of keywords in the top 10",
    average: "AVERAGE POSITION",
    allKicker: "KEYWORDS",
    allTitle: "All your tracked keywords",
    volume: "Searches / month",
    url: "Page shown",
    compKicker: "COMPETITORS",
    compTitle: "Who shows up on the same searches as you",
    domain: "Site",
    visibility: "Visibility",
    avgPos: "Average position",
    keywordsCount: "Keywords",
    compNote:
      "Sites ranking in Google on your tracked keywords. Your site is in orange.",
    channels: {
      "Organic Search": "Google (organic)",
      Direct: "Direct",
      Referral: "Other websites",
      "Organic Social": "Social media",
      "Paid Search": "Google Ads",
      "Paid Social": "Paid social",
      Email: "E-mail",
      Display: "Display",
      "Organic Maps": "Google Maps",
      "Organic Shopping": "Google Shopping",
      Unassigned: "Unassigned",
    } as Record<string, string>,
    deviceNames: {
      desktop: "Desktop",
      mobile: "Mobile",
      tablet: "Tablet",
    } as Record<string, string>,
    auditKicker: "SITE HEALTH",
    auditTitle: "The technical state of your website",
    auditErrors: "errors",
    auditWarnings: "warnings",
    auditPages: "pages checked",
    sinceLastAudit: "since the previous audit",
    issuesKicker: "TO FIX",
    issuesTitle: "The main technical issues",
    issue: "Issue",
    severity: "Severity",
    pagesAffected: "Pages affected",
    critical: "Error",
    warning: "Warning",
    issuesNote: "From our latest technical audit of the site.",
    thanks: "THANK YOU",
    coffee: "Shall we talk it over a coffee?",
  },
} as const;

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : T[K] };
export type SlideText = Widen<(typeof SLIDE_TEXT)[keyof typeof SLIDE_TEXT]>;

const cap = (text: string) => `${text[0]?.toUpperCase() ?? ""}${text.slice(1)}`;

/** The language's text with every mention of the period (month or week). */
export function slideText(
  language: keyof typeof SLIDE_TEXT,
  w: PeriodWords,
): SlideText {
  const t = SLIDE_TEXT[language];
  const cap = (text: string) =>
    `${text[0]?.toUpperCase() ?? ""}${text.slice(1)}`;
  if (language === "fr")
    return {
      ...t,
      subtitle: () => `Vos résultats sur Google ${w.inPeriod}`,
      prepared: () => `${cap(w.label)}, préparé par Votre Site Pro`,
      footer: (client: string) => `Rapport SEO, ${client}, ${w.label}`,
      summaryTitle: () => `Les chiffres ${w.ofPeriod}`,
      vsLast: `par rapport ${w.prev}`,
      summary: (clicks: string, change: string | null, top: string | null) =>
        `${clicks} personnes sont arrivées sur votre site depuis Google${change ? `, ${change} par rapport ${w.prev}` : ""}.${top ? ` La page la plus visitée : ${top}.` : ""}`,
      pagesNote: `Visites depuis Google ${w.overPeriod}, comparées ${w.prev}.`,
      queriesNote: `Les recherches qui ont amené le plus de visiteurs sur votre site ${w.thisPeriod}.`,
      before: w.prevColumn,
      upDown: (up: number, down: number) =>
        `${up} en hausse, ${down} en baisse ${w.thisPeriod}`,
    };
  return {
    ...t,
    subtitle: () => `Your results on Google ${w.inPeriod}`,
    prepared: () => `${cap(w.label)}, prepared by Votre Site Pro`,
    footer: (client: string) => `SEO report, ${client}, ${w.label}`,
    summaryTitle: () => `The numbers ${w.ofPeriod}`,
    vsLast: `compared with ${w.prev}`,
    summary: (clicks: string, change: string | null, top: string | null) =>
      `${clicks} people came to your website from Google${change ? `, ${change} on ${w.prev}` : ""}.${top ? ` Most visited page: ${top}.` : ""}`,
    pagesNote: `Visits from Google ${w.overPeriod}, compared with ${w.prev}.`,
    queriesNote: `The searches that brought the most visitors ${w.thisPeriod}.`,
    before: w.prevColumn,
    upDown: (up: number, down: number) =>
      `${up} up, ${down} down ${w.thisPeriod}`,
  };
}

export type Change = { text: string; tone: string } | null;

/** What a page section needs from the report being built. */
export type SlideKit = {
  t: SlideText;
  integer: Intl.NumberFormat;
  decimal: string;
  percentSign: string;
  percent: (now: number, before: number) => Change;
  slide: (kicker: string, title: string, body: string) => string;
};

export function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function pagePath(url: string, homepage: string) {
  try {
    const path = decodeURI(new URL(url).pathname);
    return path === "/" ? homepage : path;
  } catch {
    return url;
  }
}

// The contact on the last page, as in the Votre Site Pro decks.
export const CONTACT = [
  "Pedro Soares, Votre Site Pro",
  "pedro@votresitepro.be",
  "0474 06 04 04",
  "votresitepro.be",
];
