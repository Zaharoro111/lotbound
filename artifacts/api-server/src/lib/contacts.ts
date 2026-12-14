/**
 * The owner's contact links shown to players (login screen, page footer). The admin types a
 * handle ("@lotbound") or a full https:// link; anything else is refused, so a saved value
 * can never become a script link.
 */
export const CONTACT_KINDS = ["telegram", "instagram", "tiktok", "youtube", "discord", "x", "facebook", "email", "website"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];
export type Contacts = { note: string } & Partial<Record<ContactKind, string>>;

const HANDLE = /^@?[A-Za-z0-9._-]{1,64}$/;
const EMAIL = /^[^\s@<>"']{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

const PREFIX: Partial<Record<ContactKind, string>> = {
  telegram: "https://t.me/",
  instagram: "https://www.instagram.com/",
  tiktok: "https://www.tiktok.com/@",
  youtube: "https://www.youtube.com/@",
  discord: "https://discord.gg/",
  x: "https://x.com/",
  facebook: "https://www.facebook.com/",
};

function httpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Cleans one value; returns null when it is not a handle, link or (for email) an address. */
export function cleanContact(kind: ContactKind, raw: unknown): string | null {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value || value.length > 200) return null;
  if (kind === "email") return EMAIL.test(value) ? value : null;
  if (/^https?:\/\//i.test(value)) return httpsUrl(value);
  if (kind === "website") return httpsUrl(`https://${value}`) && /^[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/\S*)?$/.test(value) ? `https://${value}` : null;
  return HANDLE.test(value) ? value.replace(/^@/, "") : null;
}

/** The link a player's click opens. */
export function contactHref(kind: ContactKind, value: string): string {
  if (kind === "email") return `mailto:${value}`;
  if (/^https?:\/\//i.test(value)) return value;
  return `${PREFIX[kind] ?? "https://"}${value}`;
}

export interface ContactsCheck {
  contacts: Contacts;
  invalid: ContactKind[];
}

export function normalizeContacts(raw: unknown): ContactsCheck {
  const input = (raw ?? {}) as Record<string, unknown>;
  const contacts: Contacts = { note: typeof input.note === "string" ? input.note.trim().slice(0, 200) : "" };
  const invalid: ContactKind[] = [];
  for (const kind of CONTACT_KINDS) {
    const given = typeof input[kind] === "string" ? (input[kind] as string).trim() : "";
    if (!given) continue;
    const clean = cleanContact(kind, given);
    if (clean) contacts[kind] = clean;
    else invalid.push(kind);
  }
  return { contacts, invalid };
}

/** Public form: only filled entries, each with its link. */
export function publicContacts(contacts: Contacts) {
  return {
    note: contacts.note,
    links: CONTACT_KINDS.filter((kind) => contacts[kind]).map((kind) => ({
      kind,
      value: contacts[kind]!,
      href: contactHref(kind, contacts[kind]!),
    })),
  };
}
