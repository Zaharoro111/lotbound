/** Pure helpers that trim what a visiting page reports about itself. */
export const clip = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text.slice(0, max) : null;
};

/** Keeps only the scheme, host and path of a page address (no query strings with tokens). */
export function cleanReferrer(value: unknown): string | null {
  const text = clip(value, 500);
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.origin}${url.pathname === "/" ? "" : url.pathname}`.slice(0, 300);
  } catch {
    return null;
  }
}

/** "utm_source" and "ref" of the landing address, the only query values worth keeping. */
export function cleanLanding(value: unknown): string | null {
  const text = clip(value, 500);
  if (!text || !text.startsWith("/")) return null;
  try {
    const url = new URL(text, "https://x.invalid");
    const keep = ["utm_source", "utm_medium", "utm_campaign", "ref"]
      .map((key) => [key, url.searchParams.get(key)] as const)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${v!.slice(0, 60)}`);
    return `${url.pathname.slice(0, 120)}${keep.length ? `?${keep.join("&")}` : ""}`;
  } catch {
    return null;
  }
}

