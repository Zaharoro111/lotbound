import { isEmbedded } from "@/lib/embed-session";

/**
 * Tells the server once per tab (and once more after a new profile is created) that the
 * game was opened, and from where: the page that linked here, or the portal around the
 * frame. The admin "Activity" window shows it next to the visitor's address.
 */
const sent = new Set<string>();

function outsideReferrer(): string {
  try {
    const ref = document.referrer;
    if (!ref) return "";
    return new URL(ref).origin === window.location.origin ? "" : ref;
  } catch {
    return "";
  }
}

function portal(): string {
  if (!isEmbedded) return "";
  try {
    const origins = (window.location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins;
    if (origins && origins.length) return origins[origins.length - 1]!;
  } catch {
    /* not available in every browser */
  }
  return document.referrer || "embedded";
}

export function reportVisit(playerId: number | null): void {
  const key = String(playerId ?? "anon");
  if (sent.has(key)) return;
  sent.add(key);
  try {
    if (sessionStorage.getItem(`lb-visit-${key}`)) return;
    sessionStorage.setItem(`lb-visit-${key}`, "1");
  } catch {
    /* storage blocked in some frames: the in-memory set is enough */
  }
  const embed = portal();
  void fetch("/api/visit", {
    method: "POST",
    credentials: "include",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      referrer: outsideReferrer(),
      embed: embed.startsWith("http") ? embed : "",
      path: window.location.pathname + window.location.search,
    }),
  }).catch(() => undefined);
}
