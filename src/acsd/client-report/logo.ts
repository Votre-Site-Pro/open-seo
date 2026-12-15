// ACSD - find the client's logo on their own website and keep it as a data:
// URI. Every URL (page, redirect, image) goes through the audit's start-URL
// check and publicFetch, like the crawler, so a site can't point us inward.
import { normalizeAndValidateStartUrl } from "@/server/lib/audit/url-policy";
import { publicFetch } from "@/server/lib/public-fetch";

const MAX_BYTES = 400_000;
const TIMEOUT_MS = 10_000;
const HOPS = 5;

async function fetchChecked(url: string, accept: string) {
  let current = url;
  for (let hop = 0; hop < HOPS; hop++) {
    const checked = await normalizeAndValidateStartUrl(current);
    const response = await publicFetch(checked, {
      redirect: "manual",
      headers: { accept, "user-agent": "Mozilla/5.0 (compatible; VSP-SEO)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, checked).href;
      continue;
    }
    return { response, url: checked };
  }
  throw new Error("Too many redirects");
}

function attribute(tag: string, name: string) {
  const match = new RegExp(
    `\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i",
  ).exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3] ?? "").trim() : "";
}

function imageSource(tag: string) {
  for (const name of ["data-lazy-src", "data-src", "src"]) {
    const value = attribute(tag, name);
    if (value && !value.startsWith("data:")) return value;
  }
  return "";
}

const isSvg = (url: string) => /\.svg(\?|$)/i.test(url);

/** Logo URLs in the order we trust them. */
function logoCandidates(html: string, pageUrl: string): string[] {
  const found: string[] = [];
  const images = html.match(/<img\b[^>]*>/gi) ?? [];
  // WordPress custom logo, then Elementor's site-logo widget, then any image
  // that calls itself a logo (the header comes first in the page).
  for (const test of [
    (tag: string) => /custom-logo/i.test(attribute(tag, "class")),
    (tag: string) => /site-logo|logo-img|header-logo/i.test(tag),
    (tag: string) =>
      /logo/i.test(
        `${attribute(tag, "class")} ${attribute(tag, "id")} ${attribute(tag, "alt")} ${imageSource(tag)}`,
      ),
  ]) {
    for (const tag of images) {
      if (test(tag)) found.push(imageSource(tag));
    }
  }
  const schemaLogo = /"logo"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/i.exec(
    html,
  );
  if (schemaLogo?.[1]) found.push(schemaLogo[1].replaceAll("\\/", "/"));
  const touchIcon = /<link\b[^>]*rel=["']?apple-touch-icon[^>]*>/i.exec(html);
  if (touchIcon) found.push(attribute(touchIcon[0], "href"));

  const urls: string[] = [];
  for (const source of found) {
    if (!source) continue;
    try {
      const url = new URL(source, pageUrl).href;
      if (!urls.includes(url)) urls.push(url);
    } catch {
      // not a URL
    }
  }
  // Gmail doesn't show SVG, so raster logos go first.
  return [...urls.filter((url) => !isSvg(url)), ...urls.filter(isSvg)];
}

async function download(url: string) {
  const { response } = await fetchChecked(url, "image/*");
  if (!response.ok) return null;
  const type = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim();
  if (!/^image\/(png|jpe?g|gif|webp|svg\+xml)$/.test(type)) return null;
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${type};base64,${btoa(binary)}`;
}

/** The logo as a data: URI plus where it came from, or null. */
export async function detectLogo(domain: string) {
  const { response, url } = await fetchChecked(
    `https://${domain}/`,
    "text/html",
  );
  if (!response.ok) return null;
  const html = (await response.text()).slice(0, 1_000_000);
  for (const candidate of logoCandidates(html, url).slice(0, 6)) {
    try {
      const logo = await download(candidate);
      if (logo) return { logo, source: candidate };
    } catch {
      // try the next one
    }
  }
  return null;
}

/** Turns an uploaded file's data: URI into a checked one. */
export function checkedUpload(dataUri: string) {
  const match =
    /^data:(image\/(?:png|jpe?g|gif|webp|svg\+xml));base64,([a-z0-9+/=]+)$/i.exec(
      dataUri,
    );
  if (!match) return null;
  if ((match[2].length * 3) / 4 > MAX_BYTES) return null;
  return dataUri;
}

/** Splits a stored data: URI back into bytes for the public logo route. */
export function decodeLogo(dataUri: string) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUri);
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index);
  return { type: match[1], bytes };
}
