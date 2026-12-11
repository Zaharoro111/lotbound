import { cn } from "@/lib/utils";

const BACKGROUNDS = ["#14293A", "#332044", "#173B35", "#483020", "#26315B", "#4B2634", "#234A54", "#3D3D26"];
const CAT_FURS = ["#F3C87A", "#34323A", "#E7E3D8", "#B96C43", "#8995A8", "#E69DAF", "#D9B9E8", "#8E6D55", "#F0A950", "#566D5C"];
const CAT_MARKINGS = ["#F3A950", "#24242B", "#FFF7E6", "#75472E", "#C5D2E2", "#C66A88", "#A47BB8", "#604331", "#FFD66D", "#263D32"];
const GACHI_COLORS = ["#F4C95D", "#53C5C0", "#B67DF2", "#F0738C", "#75A9F8", "#F39A4C", "#71CF88", "#D7D9E1"];
const GLYPHS = [
  "☯", "☥", "𓂀", "ᚠ", "ᚢ", "ᚦ", "ᚨ", "ᚱ", "ᚲ", "ᚷ",
  "ᛉ", "ᛏ", "ᛟ", "ᛞ", "𓆣", "𓁹", "ᚹ", "ᚺ", "ᚾ", "ᛁ",
  "ᛃ", "ᛇ", "ᛈ", "ᛒ", "ᛖ", "𓋹", "ᛗ", "ᛚ", "ᛜ", "ᛝ",
  "☼", "⟁", "∞", "⌬", "◉", "⬡", "✧", "⚝", "⚚", "𓊹",
  "𓈖", "𓉐", "𓎛", "𓐍", "𓏏", "𓊖", "𓇋", "ᛋ", "ᛞ", "𓃠",
];

function itemNumber(slug: string): number {
  const match = slug.match(/_(\d{2})$/);
  return match ? Math.max(0, Number(match[1]) - 1) : 0;
}

function flagEmoji(code: string): string {
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🏳️";
  return String.fromCodePoint(...[...upper].map((letter) => 127397 + letter.charCodeAt(0)));
}

export function AvatarArtwork({ slug, className }: { slug: string; className?: string }) {
  const country = slug.match(/^avatar_flag_([a-z]{2})$/i)?.[1];
  const number = itemNumber(slug);
  const background = BACKGROUNDS[number % BACKGROUNDS.length];

  if (country) {
    return (
      <svg viewBox="0 0 64 64" className={cn("block h-full w-full", className)} role="img" aria-label={`Flag ${country.toUpperCase()}`}>
        <circle cx="32" cy="32" r="31" fill={background} />
        <text x="32" y="43" textAnchor="middle" fontSize="37" fontFamily="'Apple Color Emoji','Segoe UI Emoji',sans-serif">
          {flagEmoji(country)}
        </text>
      </svg>
    );
  }

  if (slug.startsWith("avatar_cat_")) {
    const fur = CAT_FURS[number % CAT_FURS.length];
    const marking = CAT_MARKINGS[number % CAT_MARKINGS.length];
    const eye = number % 3 === 0 ? "#70E0B4" : number % 3 === 1 ? "#85C7FF" : "#F1C95E";
    const accessory = number % 5;
    return (
      <svg viewBox="0 0 64 64" className={cn("block h-full w-full", className)} role="img" aria-label={`Original cat avatar ${number + 1}`}>
        <circle cx="32" cy="32" r="31" fill={background} />
        <path d="M13 27 12 11l16 10M51 27l1-16-16 10" fill={fur} stroke="#171923" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="m17 23-1-7 8 6m24 1 1-7-8 6" fill={marking} opacity=".8" />
        <ellipse cx="32" cy="37" rx="22" ry="20" fill={fur} stroke="#171923" strokeWidth="2.5" />
        {number % 2 === 0 && <path d="M14 33q18-13 36 0" fill="none" stroke={marking} strokeWidth="4" opacity=".8" />}
        {number % 3 === 1 && <path d="M20 49q12-11 24 0" fill="none" stroke={marking} strokeWidth="4" opacity=".8" />}
        <ellipse cx="24" cy="36" rx="3" ry="4" fill={eye} />
        <ellipse cx="40" cy="36" rx="3" ry="4" fill={eye} />
        <path d="m29 43 3 2 3-2-3-3z" fill="#E9869B" />
        <path d="M32 45q-4 5-8 1m8-1q4 5 8 1M13 43l11 2m-11 3 10 1m31-6-11 2m11 2-10 1" fill="none" stroke="#25252C" strokeWidth="1.5" strokeLinecap="round" />
        {accessory === 0 && <path d="m22 21 10-7 10 7-10 6z" fill="#F5C518" stroke="#171923" strokeWidth="1.5" />}
        {accessory === 1 && <path d="M24 20q8 7 16 0" fill="none" stroke="#F27594" strokeWidth="4" strokeLinecap="round" />}
        {accessory === 2 && <path d="M17 49q15 8 30 0" fill="none" stroke="#63D2C1" strokeWidth="4" strokeLinecap="round" />}
      </svg>
    );
  }

  if (slug.startsWith("avatar_gachi_")) {
    const accent = GACHI_COLORS[number % GACHI_COLORS.length];
    const shirt = GACHI_COLORS[(number + 3) % GACHI_COLORS.length];
    const glasses = number % 2 === 0;
    return (
      <svg viewBox="0 0 64 64" className={cn("block h-full w-full", className)} role="img" aria-label={`Original non-explicit gachi-inspired icon ${number + 1}`}>
        <circle cx="32" cy="32" r="31" fill={background} />
        <path d="M9 38q3-11 14-12l9 5 9-5q11 1 14 12l-7 7-9-6-7 7-7-7-9 6z" fill={accent} stroke="#181922" strokeWidth="2" strokeLinejoin="round" />
        <path d="M23 17q0-10 9-10t9 10v6q-1 8-9 8t-9-8z" fill="#EAB68D" stroke="#181922" strokeWidth="2" />
        <path d="M22 17q2-11 11-11 9 0 11 10-7-4-11-4-6 4-11 5z" fill="#27252D" />
        {glasses ? (
          <g fill="#24242A" stroke="#F4E6C8" strokeWidth="1">
            <rect x="22" y="17" width="9" height="6" rx="2" />
            <rect x="33" y="17" width="9" height="6" rx="2" />
            <path d="M31 19h2" />
          </g>
        ) : (
          <g fill="#22232B">
            <circle cx="27" cy="20" r="1.6" />
            <circle cx="37" cy="20" r="1.6" />
          </g>
        )}
        <path d="M28 27q4 3 8 0" fill="none" stroke="#7D3D3D" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M24 37 32 44l8-7-3 15h-10z" fill={shirt} stroke="#171923" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M7 51q25-9 50 0v13H7z" fill="#101824" opacity=".72" />
        <circle cx="49" cy="15" r="5" fill={accent} stroke="#181922" strokeWidth="1.5" />
        <path d="M47 15h4m-2-2v4" stroke="#171923" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (slug.startsWith("avatar_glyph_")) {
    const glyph = GLYPHS[number % GLYPHS.length];
    const accent = GACHI_COLORS[number % GACHI_COLORS.length];
    return (
      <svg viewBox="0 0 64 64" className={cn("block h-full w-full", className)} role="img" aria-label={`Mystery symbol ${number + 1}`}>
        <circle cx="32" cy="32" r="31" fill={background} />
        <circle cx="32" cy="32" r="23" fill="none" stroke={accent} strokeWidth="1.5" opacity=".85" />
        <path d="M32 6 36 14 45 10 46 19 55 22 50 30 57 37 48 41 49 50 40 49 32 57 27 49 18 52 17 43 8 39 13 31 7 24 16 20 17 11 26 14z" fill="none" stroke={accent} strokeWidth="1.3" opacity=".55" />
        <text x="32" y="42" textAnchor="middle" fontSize="29" fontFamily="serif" fontWeight="700" fill="#F8E8B0">
          {glyph}
        </text>
      </svg>
    );
  }

  return null;
}
