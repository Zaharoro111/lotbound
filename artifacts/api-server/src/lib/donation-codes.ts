import { randomInt } from "node:crypto";

/** Donation helpers with no database access (the rest is in donations.ts). */

export function donationConfig() {
  // Accept the link however it was pasted (no https, extra text, ?params): keep only the jar id.
  const jarId = /send\.monobank\.ua\/jar\/([A-Za-z0-9_-]+)/i.exec(process.env["MONO_JAR_URL"] ?? "")?.[1];
  const jarUrl = jarId ? `https://send.monobank.ua/jar/${jarId}` : "";
  const enabled = !!jarId;
  const rate = Number(process.env["DONATE_UAH_PER_USD"] ?? 42);
  return {
    enabled,
    jarUrl: enabled ? jarUrl : null,
    auto: enabled && !!process.env["MONO_TOKEN"],
    uahPerUsd: Number.isFinite(rate) && rate > 0 ? rate : 42,
  };
}

/** Store prices are kept in USD; donations go in hryvnias, rounded up to a multiple of 5. */
export function uahPrice(usd: number, rate: number): number {
  if (!(usd > 0)) return 0;
  return Math.ceil((usd * rate) / 5) * 5;
}

export function newDonationCode(): string {
  return String(randomInt(100_000, 1_000_000));
}

/** 6-digit codes found in a payment comment. Spaces or dashes inside the number are tolerated ("481 537"). */
export function codesInComment(comment: string): string[] {
  const joined = comment.replace(/(\d)[\s\-–.]+(?=\d)/g, "$1");
  return Array.from(new Set(joined.match(/(?<!\d)\d{6}(?!\d)/g) ?? []));
}

export function payUrl(jarUrl: string, amountUah: number, code: string): string {
  return `${jarUrl}?a=${amountUah}&t=${encodeURIComponent(code)}`;
}
