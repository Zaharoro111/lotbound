/**
 * Global chat filter: masks swear words (Russian, Ukrainian, English, including
 * Latin look-alike letters, digits and s p a c e d letters) and catches spam
 * (links, shouting, stretched letters). Duplicate messages and the 10-second
 * pause are checked in the route, which knows the player's previous messages.
 */

// Latin letters and digits people use instead of Cyrillic ones.
const LOOKALIKE: Record<string, string> = {
  a: "а", b: "в", c: "с", e: "е", h: "н", k: "к", m: "м", o: "о", p: "р", t: "т", x: "х", y: "у", u: "и",
  "1": "и", "4": "ч", i: "и", "3": "з", "0": "о", "6": "б", "@": "а", "$": "с", "ё": "е", "і": "и", "ї": "и", "є": "е", "ы": "ы",
};

const PREFIX = "(?:за|по|на|от|вы|до|у|раз|рас|при|про|пере|недо|об|о|с|из|ис|подъ|въ|съ|объ|отъ|разъ|изъ|наи|дое|ни)?";
const RU_ROOTS = [
  "ху[йеяюи]", "хуе", "пи[зс]д", "пезд", "еб[аеуилнкщ]", "ебл", "еби", "ёб", "бля", "бляд", "сук[аиуе]$", "сучк", "сучар",
  "муд[ао]к", "мудил", "пид[оаеи]р", "пидр", "педик", "гандон", "гондон", "шлюх", "залуп", "дроч", "манд[ауеыо]$",
  "херн", "хера$", "курв", "шалав", "уеб", "долбо[её]б", "ебан", "дебил", "даун$", "ублюд", "чмо$", "чмош",
];
const EN_ROOTS = [
  "fuck", "fck", "fuk", "shit", "bitch", "cunt", "ashole", "motherf", "nigg", "fag", "whore", "slut",
  "dick$", "dickhead", "bastard", "retard", "wank", "pussy",
];
const RU_RE = new RegExp(`^${PREFIX}(?:${RU_ROOTS.join("|")})`);
const EN_RE = new RegExp(`^(?:${EN_ROOTS.join("|")})`);

function toCyrillic(word: string): string {
  return [...word].map((ch) => LOOKALIKE[ch] ?? ch).join("");
}

// Russian swearing typed in Latin letters ("blyat", "pizdec", "nahuy").
const TRANSLIT: [RegExp, string][] = [
  [/shch/g, "щ"], [/sch/g, "щ"], [/zh/g, "ж"], [/kh/g, "х"], [/ch/g, "ч"], [/sh/g, "ш"], [/ya|ja/g, "я"], [/yo|jo/g, "ё"], [/yu|ju/g, "ю"],
  [/a/g, "а"], [/b/g, "б"], [/v/g, "в"], [/g/g, "г"], [/d/g, "д"], [/e/g, "е"], [/z/g, "з"], [/i/g, "и"], [/y|j/g, "й"], [/k/g, "к"],
  [/l/g, "л"], [/m/g, "м"], [/n/g, "н"], [/o/g, "о"], [/p/g, "п"], [/r/g, "р"], [/s/g, "с"], [/t/g, "т"], [/u/g, "у"], [/f/g, "ф"],
  [/h|x/g, "х"], [/c/g, "ц"], [/w/g, "в"],
];
const TRANSLIT_OK = new Set(["ebay", "ebook", "ebooks", "hue", "hues", "huey"]);
function translit(word: string): string {
  return TRANSLIT.reduce((w, [re, to]) => w.replace(re, to), word);
}

/** Lower case, no separators, no doubled letters ("ххууййй" → "хуй"). */
function squash(word: string): string {
  return word.toLowerCase().replace(/[^\p{L}\p{N}@$]/gu, "").replace(/(.)\1+/gu, "$1");
}

export function isSwear(word: string): boolean {
  const w = squash(word);
  if (w.length < 3) return false;
  const latin = w.replace(/[@$0]/g, (c) => ({ "@": "a", $: "s", "0": "o" })[c] ?? c);
  if (EN_RE.test(latin)) return true;
  if (EN_RE.test(word.toLowerCase().replace(/[^a-z]/g, ""))) return true;
  const cyr = squash(toCyrillic(w));
  if (RU_RE.test(cyr) || RU_RE.test(w.replace(/ё/g, "е"))) return true;
  return /^[a-z]+$/.test(latin) && !TRANSLIT_OK.has(latin) && RU_RE.test(squash(translit(latin)));
}

const WORD = /[\p{L}\p{N}@$*]+/gu;

/** Replaces swear words with asterisks. Returns the text and whether anything was masked. */
export function maskSwears(text: string): { text: string; masked: boolean } {
  let masked = false;
  // Words, then runs of single letters ("х у й", "f.u.c.k").
  let out = text.replace(WORD, (w) => (isSwear(w) ? ((masked = true), "*".repeat(w.length)) : w));
  out = out.replace(/(?<!\p{L})(?:\p{L}[\s._\-*]+){2,}\p{L}(?!\p{L})/gu, (run) => {
    const joined = run.replace(/[\s._\-*]+/g, "");
    return isSwear(joined) ? ((masked = true), run.replace(/\p{L}/gu, "*")) : run;
  });
  return { text: out, masked };
}

const LINK = /(https?:\/\/|www\.|t\.me\/|discord\.gg|\b[\p{L}0-9-]{2,}\s*\.\s*(com|ru|ua|net|org|io|gg|xyz|me|ly|su|by|kz|top|site|online|shop|info|biz|pro|cc|tk|рф)\b)/iu;

export type ChatCheck = { ok: true; text: string; masked: boolean } | { ok: false; reason: "empty" | "too_long" | "link" };

/** Cleans a message for the global chat. Staff may post links. */
export function cleanChatMessage(raw: string, { allowLinks = false } = {}): ChatCheck {
  let text = raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return { ok: false, reason: "empty" };
  if (text.length > 300) return { ok: false, reason: "too_long" };
  if (!allowLinks && LINK.test(text)) return { ok: false, reason: "link" };
  // Stretched letters and punctuation: "приииииивет!!!!!!" → "прииивет!!!".
  text = text.replace(/(.)\1{3,}/gu, "$1$1$1");
  // SHOUTING: mostly capitals in a longer message → lower case.
  const letters = text.replace(/[^\p{L}]/gu, "");
  const upper = letters.replace(/[^\p{Lu}]/gu, "");
  if (letters.length >= 10 && upper.length / letters.length > 0.7) text = text.toLowerCase();
  const masked = maskSwears(text);
  return { ok: true, text: masked.text, masked: masked.masked };
}

/** For duplicate detection: same words, ignoring case, spaces and punctuation. */
export function chatFingerprint(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
