/** Pure text helpers for the support bot (kept apart so tests need no database). */

export interface ReportNotice {
  id: number;
  source: string;
  username: string;
  text: string;
  roomId: number | null;
  page: string | null;
  device: string | null;
}

export function noticeText(r: ReportNotice): string {
  const lines = [
    `${r.source === "telegram" ? "💬 Повідомлення в бот" : "🐞 Скарга з гри"} #${r.id}`,
    `Від: ${r.username}`,
  ];
  if (r.roomId) lines.push(`Стіл: #${r.roomId}`);
  if (r.page && r.page !== "/") lines.push(`Сторінка: ${r.page}`);
  if (r.device) lines.push(`Пристрій: ${r.device}`);
  lines.push("", r.text.slice(0, 3000));
  if (r.source === "telegram") lines.push("", "↩️ Дайте відповідь на це повідомлення (Reply) — бот перешле її автору.");
  return lines.join("\n");
}

/** The "/start <code>" deep-link payload, or null. */
export function startPayload(text: string): string | null {
  const m = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{1,64})\s*$/.exec(text.trim());
  return m ? m[1]! : null;
}

export function commandOf(text: string): string | null {
  const m = /^\/([a-z]+)(?:@\w+)?(?:\s|$)/i.exec(text.trim());
  return m ? m[1]!.toLowerCase() : null;
}

/** "Android · Chrome" from a user-agent string. */
export function shortDevice(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, browser].filter(Boolean).join(" · ") || null;
}
