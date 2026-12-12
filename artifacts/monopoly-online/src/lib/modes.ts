import { useQuery } from "@tanstack/react-query";
import { useGetCurrentPlayer } from "@workspace/api-client-react";
import { adminFetch } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";

/** Room modes (server: lib/room-modes.ts). */
export type RoomModeId = "classic" | "quick" | "blitz" | "high_stakes" | "crisis" | "fortune" | "jackpot_fever" | "property_gamble";

export interface RoomModeInfo {
  id: RoomModeId;
  minLevel: number;
  weekendOnly?: boolean;
  rankedAllowed: boolean;
  startingCash: number;
  creditLimit: number;
  turnTimerSec: number;
  startBonus: number;
  priceMultiplier: number;
  rentMultiplier: number;
  houseCostMultiplier: number;
  jackpotShare: number;
  available: boolean;
  reason: "level" | "weekend" | null;
}

export interface RoomModesOverview {
  level: number;
  xp: number;
  levelXp: number;
  nextLevelXp: number;
  maxModeLevel: number;
  isWeekend: boolean;
  isStaff: boolean;
  modes: RoomModeInfo[];
}

export function useRoomModes(enabled = true) {
  const { data: me } = useGetCurrentPlayer();
  return useQuery({
    queryKey: ["room-modes"],
    queryFn: () => adminFetch<RoomModesOverview>("/room-modes"),
    enabled: enabled && !!me,
    staleTime: 30_000,
  });
}

type ModeText = { name: string; desc: string };
type Ui = {
  level: string; xp_to_next: string; all_open: string; from_level: string; weekend_only: string; weekend_open: string;
  cash: string; turn: string; start: string; rent: string; prices: string; casual: string; jackpot: string;
};

const MODES: Record<Lang, Record<RoomModeId, ModeText>> = {
  uk: {
    classic: { name: "Класика", desc: "Звичні правила й економіка." },
    quick: { name: "Швидка гра", desc: "20 кіл, потім перемагає найбагатший. Оренда ×1,5, за Старт +300 000$. Партія на 10–15 хвилин." },
    blitz: { name: "Бліц", desc: "Ходи по 30 с, за Старт +300 000$, оренда ×1,5, будинки дешевші. Короткі гострі партії." },
    high_stakes: { name: "Великі ставки", desc: "Старт 5 000 000$, ціни, оренда й податки ×2, кредит до 3 000 000$." },
    crisis: { name: "Криза", desc: "Старт 1 000 000$, за Старт лише 100 000$, усе дешевше, а кредит більший. Виживає обачний." },
    fortune: { name: "Фортуна", desc: "Податків немає — замість них клітинки подій. Більше несподіванок." },
    jackpot_fever: { name: "Джекпот-лихоманка", desc: "Три клітинки Джекпот, і 25% кожної оренди йде у фонд." },
    property_gamble: { name: "Жереб нерухомості", desc: "Податок, Подія, Назад і Пропуск стають жеребом: втратити, отримати або забрати нерухомість." },
  },
  ru: {
    classic: { name: "Классика", desc: "Привычные правила и экономика." },
    quick: { name: "Быстрая игра", desc: "20 кругов, потом побеждает самый богатый. Аренда ×1,5, за Старт +300 000$. Партия на 10–15 минут." },
    blitz: { name: "Блиц", desc: "Ходы по 30 с, за Старт +300 000$, аренда ×1,5, дома дешевле. Короткие острые партии." },
    high_stakes: { name: "Большие ставки", desc: "Старт 5 000 000$, цены, аренда и налоги ×2, кредит до 3 000 000$." },
    crisis: { name: "Кризис", desc: "Старт 1 000 000$, за Старт всего 100 000$, всё дешевле, а кредит больше. Выживает осторожный." },
    fortune: { name: "Фортуна", desc: "Налогов нет — вместо них клетки событий. Больше неожиданностей." },
    jackpot_fever: { name: "Джекпот-лихорадка", desc: "Три клетки Джекпот, и 25% каждой аренды идёт в фонд." },
    property_gamble: { name: "Жребий недвижимости", desc: "Налог, Событие, Назад и Пропуск становятся жребием: потерять, получить или забрать недвижимость." },
  },
  en: {
    classic: { name: "Classic", desc: "The usual rules and economy." },
    quick: { name: "Quick game", desc: "20 rounds, then the richest player wins. Rent ×1.5, +300,000$ for Start. A 10–15 minute game." },
    blitz: { name: "Blitz", desc: "30-second turns, +300,000$ for Start, rent ×1.5, cheaper houses. Short, sharp games." },
    high_stakes: { name: "High stakes", desc: "5,000,000$ to start, prices, rent and taxes ×2, credit up to 3,000,000$." },
    crisis: { name: "Crisis", desc: "1,000,000$ to start, only 100,000$ for Start, everything cheaper, more credit. Caution wins." },
    fortune: { name: "Fortune", desc: "No taxes — event spaces instead. More surprises." },
    jackpot_fever: { name: "Jackpot fever", desc: "Three Jackpot spaces, and 25% of every rent goes to the pool." },
    property_gamble: { name: "Property draw", desc: "Tax, Event, Back and Skip become a draw: lose, receive or take a property." },
  },
  he: {
    classic: { name: "קלאסי", desc: "החוקים והכלכלה הרגילים." },
    quick: { name: "משחק מהיר", desc: "20 סיבובים, ואז העשיר ביותר מנצח. שכירות ×1.5, ‎+300,000$ בהתחלה. משחק של 10–15 דקות." },
    blitz: { name: "בליץ", desc: "תורות של 30 שניות, ‎+300,000$ בהתחלה, שכירות ×1.5, בתים זולים יותר. משחקים קצרים וחדים." },
    high_stakes: { name: "הימור גבוה", desc: "5,000,000$ בפתיחה, מחירים, שכירות ומסים ×2, אשראי עד 3,000,000$." },
    crisis: { name: "משבר", desc: "1,000,000$ בפתיחה, רק 100,000$ בהתחלה, הכול זול יותר ויותר אשראי. הזהיר שורד." },
    fortune: { name: "פורטונה", desc: "אין מסים — במקומם תאי אירוע. יותר הפתעות." },
    jackpot_fever: { name: "קדחת הקופה", desc: "שלושה תאי קופת פרס, ו‑25% מכל שכירות הולכים לקופה." },
    property_gamble: { name: "הגרלת נכסים", desc: "מס, אירוע, אחורה ודילוג הופכים להגרלה: לאבד, לקבל או לקחת נכס." },
  },
  ka: {
    classic: { name: "კლასიკა", desc: "ჩვეული წესები და ეკონომიკა." },
    quick: { name: "სწრაფი თამაში", desc: "20 წრე, შემდეგ იმარჯვებს ყველაზე მდიდარი. ქირა ×1,5, სტარტზე +300 000$. 10–15 წუთიანი პარტია." },
    blitz: { name: "ბლიცი", desc: "30-წამიანი სვლები, სტარტზე +300 000$, ქირა ×1,5, სახლები იაფია. მოკლე, მწვავე პარტიები." },
    high_stakes: { name: "დიდი ფსონები", desc: "სტარტზე 5 000 000$, ფასები, ქირა და გადასახადები ×2, კრედიტი 3 000 000$-მდე." },
    crisis: { name: "კრიზისი", desc: "სტარტზე 1 000 000$, სტარტის გავლაზე მხოლოდ 100 000$, ყველაფერი იაფია, კრედიტი მეტია." },
    fortune: { name: "ფორტუნა", desc: "გადასახადები არ არის — მათ ნაცვლად მოვლენის უჯრებია. მეტი მოულოდნელობა." },
    jackpot_fever: { name: "ჯეკპოტის ციებ-ცხელება", desc: "სამი ჯეკპოტის უჯრა, ყოველი ქირის 25% ფონდში მიდის." },
    property_gamble: { name: "ქონების წილისყრა", desc: "გადასახადი, მოვლენა, უკან და გამოტოვება წილისყრად იქცევა." },
  },
  "es-MX": {
    classic: { name: "Clásico", desc: "Las reglas y la economía de siempre." },
    quick: { name: "Partida rápida", desc: "20 rondas y gana el más rico. Renta ×1.5, +300,000$ por la Salida. Una partida de 10–15 minutos." },
    blitz: { name: "Blitz", desc: "Turnos de 30 s, +300,000$ por la Salida, renta ×1.5, casas más baratas. Partidas cortas e intensas." },
    high_stakes: { name: "Apuestas altas", desc: "5,000,000$ al inicio, precios, renta e impuestos ×2, crédito hasta 3,000,000$." },
    crisis: { name: "Crisis", desc: "1,000,000$ al inicio, solo 100,000$ por la Salida, todo más barato y más crédito. Gana el prudente." },
    fortune: { name: "Fortuna", desc: "Sin impuestos: en su lugar hay casillas de evento. Más sorpresas." },
    jackpot_fever: { name: "Fiebre del bote", desc: "Tres casillas de Bote y el 25% de cada renta va al bote." },
    property_gamble: { name: "Sorteo de propiedades", desc: "Impuesto, Evento, Retrocede y Pausa se vuelven un sorteo de propiedades." },
  },
};

const UI: Record<Lang, Ui> = {
  uk: { level: "Рівень", xp_to_next: "до наступного", all_open: "Усі режими відкрито", from_level: "з {n} рівня", weekend_only: "лише Сб і Нд", weekend_open: "Відкрито на вихідні", cash: "Капітал", turn: "Хід", start: "Старт", rent: "Оренда", prices: "Ціни", casual: "Лише звичайна гра", jackpot: "у джекпот" },
  ru: { level: "Уровень", xp_to_next: "до следующего", all_open: "Все режимы открыты", from_level: "с {n} уровня", weekend_only: "только Сб и Вс", weekend_open: "Открыто на выходные", cash: "Капитал", turn: "Ход", start: "Старт", rent: "Аренда", prices: "Цены", casual: "Только обычная игра", jackpot: "в джекпот" },
  en: { level: "Level", xp_to_next: "to next", all_open: "All modes unlocked", from_level: "from level {n}", weekend_only: "Sat & Sun only", weekend_open: "Open this weekend", cash: "Cash", turn: "Turn", start: "Start", rent: "Rent", prices: "Prices", casual: "Casual only", jackpot: "to jackpot" },
  he: { level: "רמה", xp_to_next: "לרמה הבאה", all_open: "כל המצבים פתוחים", from_level: "מרמה {n}", weekend_only: "רק שבת וראשון", weekend_open: "פתוח בסוף השבוע", cash: "הון", turn: "תור", start: "התחלה", rent: "שכירות", prices: "מחירים", casual: "משחק רגיל בלבד", jackpot: "לקופה" },
  ka: { level: "დონე", xp_to_next: "შემდეგამდე", all_open: "ყველა რეჟიმი გახსნილია", from_level: "{n} დონიდან", weekend_only: "მხოლოდ შაბ. და კვ.", weekend_open: "ღიაა შაბათ-კვირას", cash: "კაპიტალი", turn: "სვლა", start: "სტარტი", rent: "ქირა", prices: "ფასები", casual: "მხოლოდ ჩვეულებრივი თამაში", jackpot: "ჯეკპოტში" },
  "es-MX": { level: "Nivel", xp_to_next: "para el siguiente", all_open: "Todos los modos desbloqueados", from_level: "desde el nivel {n}", weekend_only: "solo sáb. y dom.", weekend_open: "Abierto este fin de semana", cash: "Capital", turn: "Turno", start: "Salida", rent: "Renta", prices: "Precios", casual: "Solo partida casual", jackpot: "al bote" },
};

export function useModeText() {
  const { lang } = useI18n();
  const modes = MODES[lang] ?? MODES.en;
  const ui = UI[lang] ?? UI.en;
  return {
    modeName: (id: string) => modes[id as RoomModeId]?.name ?? id,
    modeDesc: (id: string) => modes[id as RoomModeId]?.desc ?? "",
    ui,
    lang,
  };
}
