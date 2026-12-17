import { cn } from "@/lib/utils";
import { leaderPhoto, leaderQid } from "@/lib/leaders";
import { footballId } from "@/lib/footballers";
import { FootballerAvatar } from "@/components/footballer-avatar";
import catCredits from "@/lib/cat-credits.json";
import { GachiAvatar } from "@/components/gachi-avatar";
import { ElPatronAvatar } from "@/components/el-patron-avatar";

const BACKGROUNDS = ["#14293A", "#332044", "#173B35", "#483020", "#26315B", "#4B2634", "#234A54", "#3D3D26"];
const ASSETS = import.meta.env.BASE_URL;
const CAT_CREDITS: Record<string, { author: string; license: string }> = Object.fromEntries(
  catCredits.map((c) => [c.slug, { author: c.author, license: c.license }]),
);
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

  const footballer = footballId(slug);
  if (footballer) return <FootballerAvatar id={footballer} className={cn("rounded-full", className)} />;

  const leader = leaderQid(slug);
  if (leader) {
    return (
      <img src={leaderPhoto(leader)} alt="" loading="lazy" draggable={false}
        className={cn("block h-full w-full rounded-full object-cover", className)} />
    );
  }

  if (country) {
    // Real flag images (flag-icons, MIT): emoji flags show up as two letters on Windows.
    return (
      <img src={`${ASSETS}flags/${country.toLowerCase()}.svg`} alt={`Flag ${country.toUpperCase()}`} loading="lazy" draggable={false}
        className={cn("block h-full w-full rounded-full object-cover", className)} />
    );
  }

  if (slug.startsWith("avatar_cat_")) {
    // Photos from Wikimedia Commons under free licenses; authors in /cats/credits.html.
    const credit = CAT_CREDITS[slug];
    return (
      <img src={`${ASSETS}cats/cat_${String(number + 1).padStart(2, "0")}.jpg`} alt={`Cat ${number + 1}`} loading="lazy" draggable={false}
        title={credit ? `Фото: ${credit.author} · ${credit.license} · Wikimedia Commons` : undefined}
        className={cn("block h-full w-full rounded-full object-cover", className)} />
    );
  }

  if (slug === "avatar_premium_el_patron") {
    return <ElPatronAvatar className={className} />;
  }

  if (slug.startsWith("avatar_gachi_")) {
    return <GachiAvatar index={number} className={className} />;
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
