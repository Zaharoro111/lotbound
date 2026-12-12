import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Chat stickers: original drawings, one character per pack, with emotions.
 * Ids must match the server (api-server/src/lib/stickers.ts): "<pack>.<emotion>".
 */
export const STICKER_PACK_IDS = ["coin", "dice", "shark", "cat", "piggy", "crown"] as const;
export type StickerPackId = (typeof STICKER_PACK_IDS)[number];

const PACK_NAMES: Record<Lang, Record<StickerPackId, string>> = {
  uk: { coin: "Монетка Лотик", dice: "Кубики", shark: "Акула Угод", cat: "Котики-магнати", piggy: "Банкрут-шоу", crown: "Золота корона" },
  ru: { coin: "Монетка Лотик", dice: "Кубики", shark: "Акула Сделок", cat: "Котики-магнаты", piggy: "Банкрот-шоу", crown: "Золотая корона" },
  en: { coin: "Lotty the Coin", dice: "Dice", shark: "Deal Shark", cat: "Tycoon Cats", piggy: "Bankrupt Show", crown: "Golden Crown" },
  he: { coin: "לוטי המטבע", dice: "קוביות", shark: "כריש העסקאות", cat: "חתולים טייקונים", piggy: "מופע פשיטת רגל", crown: "כתר הזהב" },
  ka: { coin: "მონეტა ლოტი", dice: "კამათლები", shark: "გარიგებების ზვიგენი", cat: "კატა-მაგნატები", piggy: "გაკოტრების შოუ", crown: "ოქროს გვირგვინი" },
  "es-MX": { coin: "Lotty la Moneda", dice: "Dados", shark: "Tiburón de Tratos", cat: "Gatos Magnates", piggy: "Show de la Quiebra", crown: "Corona Dorada" },
};

type Caption = "hi" | "lol" | "love" | "cool" | "think" | "shock" | "cry" | "angry" | "gg" | "money" | "double" | "luck" | "deal" | "mine" | "rich" | "sleep" | "broke" | "tax" | "boss" | "party";
const CAPTIONS: Record<Lang, Record<Caption, string>> = {
  uk: { hi: "ПРИВІТ!", lol: "ХА-ХА", love: "ЛЮБЛЮ", cool: "КРУТО", think: "ХМ…", shock: "ЩО?!", cry: "НУ ЧОМУ", angry: "ГРРР", gg: "GG", money: "ГРОШІ!", double: "ДУБЛЬ!", luck: "НА УДАЧУ", deal: "УГОДА?", mine: "МОЄ!", rich: "БАГАТІЙ", sleep: "ХРРР", broke: "0 $", tax: "ПОДАТОК", boss: "БОС", party: "ВЕЧІРКА" },
  ru: { hi: "ПРИВЕТ!", lol: "ХА-ХА", love: "ЛЮБЛЮ", cool: "КРУТО", think: "ХМ…", shock: "ЧТО?!", cry: "НУ ПОЧЕМУ", angry: "ГРРР", gg: "GG", money: "ДЕНЬГИ!", double: "ДУБЛЬ!", luck: "НА УДАЧУ", deal: "СДЕЛКА?", mine: "МОЁ!", rich: "БОГАЧ", sleep: "ХРРР", broke: "0 $", tax: "НАЛОГ", boss: "БОСС", party: "ВЕЧЕРИНКА" },
  en: { hi: "HI!", lol: "LOL", love: "LOVE IT", cool: "COOL", think: "HMM…", shock: "WHAT?!", cry: "WHY", angry: "GRRR", gg: "GG", money: "MONEY!", double: "DOUBLE!", luck: "GOOD LUCK", deal: "DEAL?", mine: "MINE!", rich: "RICH", sleep: "ZZZ", broke: "$0", tax: "TAX", boss: "BOSS", party: "PARTY" },
  he: { hi: "!היי", lol: "חחח", love: "אוהב", cool: "מגניב", think: "…הממ", shock: "?!מה", cry: "למה", angry: "גררר", gg: "GG", money: "!כסף", double: "!דאבל", luck: "בהצלחה", deal: "?עסקה", mine: "!שלי", rich: "עשיר", sleep: "ZZZ", broke: "$0", tax: "מס", boss: "בוס", party: "מסיבה" },
  ka: { hi: "სალამი!", lol: "ჰა-ჰა", love: "მიყვარს", cool: "მაგარია", think: "ჰმ…", shock: "რა?!", cry: "რატომ", angry: "გრრრ", gg: "GG", money: "ფული!", double: "დუბლი!", luck: "წარმატებას", deal: "გარიგება?", mine: "ჩემია!", rich: "მდიდარი", sleep: "ხრრრ", broke: "0 $", tax: "გადასახადი", boss: "ბოსი", party: "წვეულება" },
  "es-MX": { hi: "¡HOLA!", lol: "JAJA", love: "LO AMO", cool: "CHIDO", think: "MMM…", shock: "¡¿QUÉ?!", cry: "¿POR QUÉ?", angry: "GRRR", gg: "GG", money: "¡LANA!", double: "¡DOBLE!", luck: "SUERTE", deal: "¿TRATO?", mine: "¡MÍO!", rich: "RICO", sleep: "ZZZ", broke: "$0", tax: "IMPUESTO", boss: "JEFE", party: "FIESTA" },
};

const EMOTIONS = ["hi", "lol", "love", "cool", "think", "shock", "cry", "angry"] as const;
const EXTRA: Record<StickerPackId, [Caption, Caption]> = {
  coin: ["gg", "money"], dice: ["double", "luck"], shark: ["deal", "mine"], cat: ["rich", "sleep"], piggy: ["broke", "tax"], crown: ["boss", "party"],
};
export const PACK_STICKERS: Record<StickerPackId, string[]> = Object.fromEntries(
  STICKER_PACK_IDS.map((p) => [p, [...EMOTIONS, ...EXTRA[p]].map((e) => `${p}.${e}`)]),
) as Record<StickerPackId, string[]>;

export function usePackName() {
  const { lang } = useI18n();
  return (id: string) => (PACK_NAMES[lang] ?? PACK_NAMES.en)[id as StickerPackId] ?? id;
}

// ---------------------------------------------------------------- drawing

type Face = "hi" | "lol" | "love" | "cool" | "think" | "shock" | "cry" | "angry" | "sleep" | "smug";
const INK = "#1b1d29";

/** Eyes, brows and mouth around (cx, cy). */
function face(kind: Face, cx: number, cy: number, s = 1): ReactNode {
  const ex = 14 * s, ey = cy - 4 * s, my = cy + 14 * s;
  const eye = (x: number) => <ellipse cx={x} cy={ey} rx={4.2 * s} ry={5.4 * s} fill={INK} />;
  const shine = (x: number) => <circle cx={x + 1.4 * s} cy={ey - 2 * s} r={1.5 * s} fill="#fff" />;
  const cheeks = <g fill="#ff7b9c" opacity=".55"><ellipse cx={cx - 22 * s} cy={cy + 6 * s} rx={5 * s} ry={3 * s} /><ellipse cx={cx + 22 * s} cy={cy + 6 * s} rx={5 * s} ry={3 * s} /></g>;
  const stroke = { stroke: INK, strokeWidth: 3 * s, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  switch (kind) {
    case "hi":
      return <g>{cheeks}<path d={`M${cx - ex - 5 * s} ${ey + 2 * s}q5 -7 10 0M${cx + ex - 5 * s} ${ey + 2 * s}q5 -7 10 0`} {...stroke} /><path d={`M${cx - 10 * s} ${my - 3 * s}q10 12 20 0z`} fill="#7a2335" stroke={INK} strokeWidth={2.5 * s} strokeLinejoin="round" /></g>;
    case "lol":
      return <g>{cheeks}<path d={`M${cx - ex - 5 * s} ${ey - 3 * s}l9 4-9 4M${cx + ex + 5 * s} ${ey - 3 * s}l-9 4 9 4`} {...stroke} /><path d={`M${cx - 14 * s} ${my - 6 * s}h28q-2 16-14 16t-14-16z`} fill="#7a2335" stroke={INK} strokeWidth={2.5 * s} strokeLinejoin="round" /><path d={`M${cx - 8 * s} ${my + 6 * s}q8-5 16 0`} fill="#ff8fa3" /><path d={`M${cx - ex - 9 * s} ${ey + 4 * s}q-4 8 0 11q4-3 0-11M${cx + ex + 9 * s} ${ey + 4 * s}q-4 8 0 11q4-3 0-11`} fill="#5ec8ff" /></g>;
    case "love": {
      const heart = (x: number) => <path d={`M${x} ${ey + 5 * s}c-9-6-9-13-4-14 2-1 4 0 4 3 0-3 2-4 4-3 5 1 5 8-4 14z`} fill="#ff3d6e" stroke={INK} strokeWidth={1.6 * s} />;
      return <g>{cheeks}{heart(cx - ex)}{heart(cx + ex)}<path d={`M${cx - 9 * s} ${my - 2 * s}q9 9 18 0`} {...stroke} /></g>;
    }
    case "cool":
      return <g><path d={`M${cx - 30 * s} ${ey - 6 * s}h60v4l-4 0q-1 10-11 10t-11-9h-4q-1 9-11 9t-11-10h-4z`} fill="#11131c" stroke={INK} strokeWidth={2 * s} /><path d={`M${cx - 20 * s} ${ey - 3 * s}l5 0M${cx + 8 * s} ${ey - 3 * s}l5 0`} stroke="#8fd3ff" strokeWidth={2 * s} strokeLinecap="round" /><path d={`M${cx - 6 * s} ${my}q8 5 14-3`} {...stroke} /></g>;
    case "smug":
      return <g><path d={`M${cx - ex - 5 * s} ${ey}h10M${cx + ex - 5 * s} ${ey}h10`} {...stroke} /><path d={`M${cx - 8 * s} ${my}q10 5 16-4`} {...stroke} /></g>;
    case "think":
      return <g><ellipse cx={cx - ex + 2 * s} cy={ey - 2 * s} rx={3.5 * s} ry={4.5 * s} fill={INK} /><ellipse cx={cx + ex + 2 * s} cy={ey - 2 * s} rx={3.5 * s} ry={4.5 * s} fill={INK} /><path d={`M${cx - ex - 6 * s} ${ey - 11 * s}l9-3M${cx + ex - 3 * s} ${ey - 13 * s}l9 2`} {...stroke} /><path d={`M${cx - 7 * s} ${my}h12`} {...stroke} /></g>;
    case "shock":
      return <g><circle cx={cx - ex} cy={ey} r={7 * s} fill="#fff" stroke={INK} strokeWidth={2.5 * s} /><circle cx={cx + ex} cy={ey} r={7 * s} fill="#fff" stroke={INK} strokeWidth={2.5 * s} /><circle cx={cx - ex} cy={ey} r={2.6 * s} fill={INK} /><circle cx={cx + ex} cy={ey} r={2.6 * s} fill={INK} /><ellipse cx={cx} cy={my + 2 * s} rx={6 * s} ry={8 * s} fill="#7a2335" stroke={INK} strokeWidth={2.5 * s} /></g>;
    case "cry":
      return <g><path d={`M${cx - ex - 6 * s} ${ey - 8 * s}l10 4M${cx + ex + 6 * s} ${ey - 8 * s}l-10 4`} {...stroke} /><path d={`M${cx - ex - 5 * s} ${ey + 1 * s}q5-5 10 0M${cx + ex - 5 * s} ${ey + 1 * s}q5-5 10 0`} {...stroke} /><path d={`M${cx - ex - 3 * s} ${ey + 4 * s}v26M${cx + ex + 3 * s} ${ey + 4 * s}v26`} stroke="#5ec8ff" strokeWidth={5 * s} strokeLinecap="round" opacity=".9" /><path d={`M${cx - 9 * s} ${my + 4 * s}q9-9 18 0`} {...stroke} /></g>;
    case "angry":
      return <g><path d={`M${cx - ex - 8 * s} ${ey - 10 * s}l13 6M${cx + ex + 8 * s} ${ey - 10 * s}l-13 6`} stroke={INK} strokeWidth={4 * s} strokeLinecap="round" />{eye(cx - ex)}{eye(cx + ex)}<rect x={cx - 11 * s} y={my - 4 * s} width={22 * s} height={9 * s} rx={3 * s} fill="#fff" stroke={INK} strokeWidth={2.5 * s} /><path d={`M${cx - 4 * s} ${my - 4 * s}v9M${cx + 4 * s} ${my - 4 * s}v9`} stroke={INK} strokeWidth={1.5 * s} /></g>;
    case "sleep":
      return <g>{cheeks}<path d={`M${cx - ex - 5 * s} ${ey}q5 5 10 0M${cx + ex - 5 * s} ${ey}q5 5 10 0`} {...stroke} /><ellipse cx={cx} cy={my} rx={4 * s} ry={3 * s} fill="#7a2335" /></g>;
  }
  return <g>{eye(cx - ex)}{eye(cx + ex)}{shine(cx - ex)}{shine(cx + ex)}</g>;
}

/** Little extras around the character for each emotion. */
function decor(kind: Caption): ReactNode {
  switch (kind) {
    case "hi": return <g><circle cx="104" cy="42" r="9" fill="#ffd36b" stroke={INK} strokeWidth="2.5" /><path d="M112 26q6 4 6 12M117 20q9 7 8 19" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" /></g>;
    case "love": return <g fill="#ff3d6e" stroke={INK} strokeWidth="1.5"><path d="M18 30c-8-5-8-11-4-12 2 0 3 1 4 3 1-2 2-3 4-3 4 1 4 7-4 12z" /><path d="M108 22c-6-4-6-9-3-10 1 0 2 1 3 2 1-1 2-2 3-2 3 1 3 6-3 10z" /></g>;
    case "think": return <g><circle cx="102" cy="26" r="12" fill="#fff" stroke={INK} strokeWidth="2.5" /><text x="102" y="32" textAnchor="middle" fontSize="17" fontWeight="900" fill={INK}>?</text><circle cx="90" cy="42" r="3" fill="#fff" stroke={INK} strokeWidth="2" /></g>;
    case "shock": return <path d="M104 30q-6 9 0 12q6-3 0-12z" fill="#5ec8ff" stroke={INK} strokeWidth="2" />;
    case "angry": return <g fill="#d9dde8" stroke={INK} strokeWidth="2"><path d="M14 30q-6-6 0-12q6-6 12 0q-6 2-4 8t-8 4z" /><path d="M114 30q6-6 0-12q-6-6-12 0q6 2 4 8t8 4z" /></g>;
    case "cool": return <path d="M106 26l3-8 3 8 8 3-8 3-3 8-3-8-8-3z" fill="#fff6c2" stroke={INK} strokeWidth="1.5" />;
    case "money": return <g>{[18, 100, 30, 92].map((x, i) => <g key={i} transform={`translate(${x} ${14 + (i % 2) * 18}) rotate(${i * 25 - 20})`}><rect x="-10" y="-6" width="20" height="12" rx="2" fill="#7bd88f" stroke={INK} strokeWidth="1.8" /><text x="0" y="4" textAnchor="middle" fontSize="9" fontWeight="900" fill="#1f5c2d">$</text></g>)}</g>;
    case "luck": return <g transform="translate(104 26)"><g fill="#4fc36b" stroke={INK} strokeWidth="1.8">{[0, 90, 180, 270].map((r) => <circle key={r} cx="0" cy="-6" r="6" transform={`rotate(${r})`} />)}</g><path d="M0 0q4 10 2 16" stroke={INK} strokeWidth="2" fill="none" /></g>;
    case "party": return <g>{[[16, 20, "#ff3d6e"], [30, 10, "#5ec8ff"], [100, 14, "#7bd88f"], [112, 30, "#ffd36b"], [20, 44, "#b98bff"], [108, 50, "#ff8f3d"]].map(([x, y, c], i) => <rect key={i} x={x as number} y={y as number} width="7" height="4" rx="1" fill={c as string} transform={`rotate(${i * 40} ${x} ${y})`} />)}</g>;
    case "sleep": return <g fill={INK} fontWeight="900"><text x="96" y="34" fontSize="16">Z</text><text x="108" y="22" fontSize="12">z</text><text x="116" y="12" fontSize="9">z</text></g>;
  }
  return null;
}

function body(pack: StickerPackId, extra: Caption): ReactNode {
  switch (pack) {
    case "coin":
      return <g><circle cx="64" cy="64" r="44" fill="#f2b51c" stroke={INK} strokeWidth="4" /><circle cx="64" cy="64" r="35" fill="#ffd34d" /><path d="M36 40q10-12 26-14" stroke="#fff3b0" strokeWidth="5" strokeLinecap="round" fill="none" /></g>;
    case "dice": {
      const one = (x: number, y: number, r: number) => <g transform={`rotate(${r} ${x + 40} ${y + 40})`}><rect x={x} y={y} width="80" height="80" rx="18" fill="#fbfaf5" stroke={INK} strokeWidth="4" /><g fill="#e0434b">{[[14, 14], [66, 14], [14, 66], [66, 66]].map(([a, b], i) => <circle key={i} cx={x + a!} cy={y + b!} r="5" />)}</g></g>;
      return extra === "double" ? <g>{one(10, 34, -12)}{one(40, 24, 10)}</g> : one(24, 22, -4);
    }
    case "shark":
      return <g><path d="M60 14l14 26H48z" fill="#4f8fd6" stroke={INK} strokeWidth="4" strokeLinejoin="round" /><ellipse cx="64" cy="66" rx="46" ry="40" fill="#5ea3ec" stroke={INK} strokeWidth="4" /><path d="M30 84q34 26 68 0q-10 20-34 20t-34-20z" fill="#eef5ff" /><path d="M58 92l6 8 6-8-6-4z" fill="#d23b4a" stroke={INK} strokeWidth="2" /><path d="M64 100l-5 12h10z" fill="#d23b4a" stroke={INK} strokeWidth="2" /><path d="M24 58l-8-4M24 66h-9M104 58l8-4M104 66h9" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></g>;
    case "cat":
      return <g><path d="M26 52 22 16l30 18M102 52l4-36-30 18" fill="#f39c3d" stroke={INK} strokeWidth="4" strokeLinejoin="round" /><path d="M30 44l-2-18 14 9M98 44l2-18-14 9" fill="#ffc3cf" /><ellipse cx="64" cy="68" rx="46" ry="40" fill="#f6a94a" stroke={INK} strokeWidth="4" /><path d="M52 32q2 8 0 14M64 30v16M76 32q-2 8 0 14" stroke="#c96f1e" strokeWidth="4" strokeLinecap="round" /><path d="M18 74l18 2M18 82l18-1M110 74l-18 2M110 82l-18-1" stroke={INK} strokeWidth="2" strokeLinecap="round" /><path d="M60 76l4 3 4-3z" fill="#e8607a" /></g>;
    case "piggy":
      return <g><path d="M30 34l6-16 16 12M98 34l-6-16-16 12" fill="#f7a6bd" stroke={INK} strokeWidth="4" strokeLinejoin="round" /><ellipse cx="64" cy="66" rx="48" ry="40" fill="#ffbdd0" stroke={INK} strokeWidth="4" /><rect x="52" y="26" width="24" height="6" rx="3" fill={INK} /><ellipse cx="64" cy="80" rx="14" ry="10" fill="#f78fae" stroke={INK} strokeWidth="3" /><circle cx="59" cy="80" r="2.6" fill={INK} /><circle cx="69" cy="80" r="2.6" fill={INK} /></g>;
    case "crown":
      return <g><path d="M28 40l10-26 14 18 12-22 12 22 14-18 10 26z" fill="#ffd34d" stroke={INK} strokeWidth="4" strokeLinejoin="round" /><circle cx="64" cy="20" r="4" fill="#ff3d6e" stroke={INK} strokeWidth="2" /><circle cx="38" cy="22" r="3" fill="#5ec8ff" stroke={INK} strokeWidth="2" /><circle cx="90" cy="22" r="3" fill="#7bd88f" stroke={INK} strokeWidth="2" /><ellipse cx="64" cy="72" rx="44" ry="38" fill="#f5c542" stroke={INK} strokeWidth="4" /><path d="M36 54q8-10 22-12" stroke="#fff3b0" strokeWidth="5" strokeLinecap="round" fill="none" /></g>;
  }
}

/** Pack-specific props for the two extra stickers. */
function prop(pack: StickerPackId, extra: Caption): ReactNode {
  switch (extra) {
    case "gg": return <g><rect x="78" y="12" width="40" height="26" rx="6" fill="#7b5cff" stroke={INK} strokeWidth="3" /><text x="98" y="31" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff">GG</text></g>;
    case "deal": return <g transform="translate(96 30)"><path d="M-14 0l10-8 8 4 10-6 6 10-12 10-8-2z" fill="#ffc98f" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /></g>;
    case "mine": return <g transform="translate(98 22)"><path d="M-14 2 0-12 14 2v14h-28z" fill="#e35d5d" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><rect x="-4" y="6" width="8" height="10" fill="#ffe7a6" stroke={INK} strokeWidth="2" /></g>;
    case "rich": return <g><path d="M38 34h52v-6H38z" fill={INK} /><rect x="46" y="4" width="36" height="26" rx="3" fill={INK} /><rect x="46" y="22" width="36" height="5" fill="#d23b4a" /><circle cx="78" cy="58" r="9" fill="none" stroke="#c9a227" strokeWidth="3" /><path d="M86 64l4 18" stroke="#c9a227" strokeWidth="2" /><g transform="translate(108 96)"><path d="M-12 -4q0-10 12-10t12 10v10h-24z" fill="#c8a56a" stroke={INK} strokeWidth="2.5" /><text x="0" y="6" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1f5c2d">$</text></g></g>;
    case "broke": return <g><path d="M96 20q6-8 12 0M102 16v-6" stroke="#9aa0b4" strokeWidth="2.5" fill="none" strokeLinecap="round" /><path d="M94 26q8-2 16 0q-8 8-16 0z" fill="#c9cfe0" stroke={INK} strokeWidth="1.5" /></g>;
    case "tax": return <g transform="translate(100 34) rotate(10)"><rect x="-14" y="-18" width="28" height="34" rx="3" fill="#fff" stroke={INK} strokeWidth="2.5" /><path d="M-8-8h16M-8-1h16M-8 6h10" stroke="#9aa0b4" strokeWidth="2.5" /><text x="6" y="14" fontSize="10" fontWeight="900" fill="#d23b4a">%</text></g>;
    case "boss": return <path d="M44 106l20-10 20 10-6-16z" fill={INK} />;
  }
  void pack;
  return null;
}

const FACE_OF: Partial<Record<Caption, Face>> = {
  gg: "cool", money: "lol", double: "shock", luck: "hi", deal: "smug", mine: "lol", rich: "smug", sleep: "sleep", broke: "cry", tax: "cry", boss: "cool", party: "lol",
};

/** One sticker, drawn at any size; `animate` adds a small bounce like an animated sticker. */
export function Sticker({ id, size = 112, animate = true, className }: { id: string; size?: number; animate?: boolean; className?: string }) {
  const { lang } = useI18n();
  const [pack, emotion] = id.split(".") as [StickerPackId, Caption];
  if (!STICKER_PACK_IDS.includes(pack) || !emotion) return null;
  const caption = (CAPTIONS[lang] ?? CAPTIONS.en)[emotion] ?? "";
  const faceKind: Face = (EMOTIONS as readonly string[]).includes(emotion) ? (emotion as Face) : FACE_OF[emotion] ?? "hi";
  const isDice = pack === "dice";
  const cy = pack === "crown" ? 74 : isDice ? 62 : 66;
  const motion = emotion === "angry" || emotion === "shock" ? "sticker-shake" : emotion === "cry" || emotion === "sleep" ? "sticker-sway" : "sticker-bounce";
  return (
    <svg viewBox="0 0 128 140" width={size} height={size * 140 / 128} role="img" aria-label={caption} className={cn("block select-none", animate && motion, className)}>
      <ellipse cx="64" cy="122" rx="36" ry="5" fill="#000" opacity=".18" />
      <g className={animate ? "sticker-body" : undefined}>
        {body(pack, emotion)}
        {emotion === "double" ? <>{face("shock", 50, 74, 0.7)}{face("lol", 80, 64, 0.7)}</> : face(faceKind, 64, cy)}
        {decor(emotion) ?? decor(faceKind as Caption)}
        {prop(pack, emotion)}
      </g>
      {caption && (
        <g>
          <text x="64" y="134" textAnchor="middle" fontSize={caption.length > 8 ? 12 : 15} fontWeight="900" fontFamily="system-ui, sans-serif"
            fill="#fff" stroke={INK} strokeWidth="4" paintOrder="stroke" letterSpacing=".5">{caption}</text>
        </g>
      )}
    </svg>
  );
}
