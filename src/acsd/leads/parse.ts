// ACSD - turn an Elementor Forms or JetFormBuilder webhook body into a lead.
// Elementor posts form-encoded fields (labels as keys, or fields[id][title] /
// fields[id][value] with "Advanced Data" on); JetFormBuilder posts JSON.

export type ParsedLead = {
  formName: string | null;
  pageUrl: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  message: string | null;
  fields: Array<[string, string]>;
};

const MAX_FIELDS = 60;
const MAX_VALUE = 5000;

// Elementor's metadata we don't keep (IP and browser are personal data we
// have no use for).
const SKIP =
  /^(remote[ _]ip|user[ _]agent|powered[ _]by|date|time|credit|_wp|action|nonce)/i;
const PAGE_URL = /^(page[ _]url|referr?er|page|url|source[ _]url)$/i;
const FORM_NAME = /^(form[ _]?name|form[ _]?id|form)$/i;
const NAME =
  /^(full[ _]?name|name|nom|prenom|prénom|naam|voornaam|nume|your[ _-]name)$/i;
const EMAIL = /(e-?mail|courriel)/i;
const PHONE = /(phone|tel|téléphone|telefoon|telefon|gsm|mobile|mobil)/i;
const MESSAGE =
  /(message|mesaj|bericht|commentaire|comment|demande|vraag|details|description)/i;
const EMAIL_VALUE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(clean).join(", ");
  if (typeof value === "object")
    return JSON.stringify(value).slice(0, MAX_VALUE);
  if (typeof value === "string") return value.trim().slice(0, MAX_VALUE);
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return "";
}

function pairsFromEntries(entries: Array<[string, unknown]>) {
  const advanced = new Map<string, { title?: string; value?: string }>();
  const pairs: Array<[string, string]> = [];
  for (const [key, raw] of entries) {
    const value = clean(raw);
    const field = /^fields\[([^\]]+)\]\[(title|value)\]$/.exec(key);
    if (field) {
      const entry = advanced.get(field[1]) ?? {};
      entry[field[2] === "title" ? "title" : "value"] = value;
      advanced.set(field[1], entry);
      continue;
    }
    const meta = /^meta\[([^\]]+)\]\[value\]$/.exec(key);
    if (meta) {
      pairs.push([meta[1], value]);
      continue;
    }
    if (key === "form[name]") {
      pairs.push(["form_name", value]);
      continue;
    }
    if (/^(form|meta|fields)\[/.test(key)) continue;
    pairs.push([key, value]);
  }
  for (const [id, entry] of advanced)
    pairs.push([entry.title || id, entry.value ?? ""]);
  return pairs;
}

export function parseLeadBody(
  contentType: string,
  body: string,
): ParsedLead | null {
  let entries: Array<[string, unknown]>;
  if (contentType.includes("json")) {
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      return null;
    }
    if (!json || typeof json !== "object" || Array.isArray(json)) return null;
    entries = Object.entries(json);
  } else {
    entries = [...new URLSearchParams(body).entries()];
  }

  const lead: ParsedLead = {
    formName: null,
    pageUrl: null,
    name: null,
    email: null,
    phone: null,
    message: null,
    fields: [],
  };
  for (const [label, value] of pairsFromEntries(entries)) {
    if (!value || SKIP.test(label)) continue;
    if (PAGE_URL.test(label)) {
      lead.pageUrl ??= value;
      continue;
    }
    if (FORM_NAME.test(label)) {
      lead.formName ??= value;
      continue;
    }
    if (lead.fields.length >= MAX_FIELDS) continue;
    lead.fields.push([label, value]);
    if (EMAIL.test(label) && EMAIL_VALUE.test(value)) lead.email ??= value;
    else if (PHONE.test(label)) lead.phone ??= value;
    else if (MESSAGE.test(label)) lead.message ??= value;
    else if (NAME.test(label)) lead.name ??= value;
  }
  lead.email ??=
    lead.fields.find(([, value]) => EMAIL_VALUE.test(value))?.[1] ?? null;
  return lead.fields.length > 0 ? lead : null;
}
