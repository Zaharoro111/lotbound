import type { Lang } from "@/lib/i18n";

/** Footballer avatars: a jersey in the national team's colours. Mirrors the server's FOOTBALLERS list. */
export const FOOTBALL_PREFIX = "avatar_football_";
export const footballId = (slug: string) => (slug.startsWith(FOOTBALL_PREFIX) ? slug.slice(FOOTBALL_PREFIX.length) : null);

export type Footballer = {
  /** Name in Cyrillic (uk/ru) and in Latin letters (other languages). */
  uk: string;
  ru: string;
  en: string;
  /** Surname printed on the back of the shirt. */
  short: string;
  country: string;
  number: number;
  /** Shirt, trim and number colours. */
  shirt: string;
  trim: string;
  ink: string;
  /** Vertical stripes (Argentina) or a checkerboard (Croatia). */
  pattern?: "stripes" | "checks";
  legend?: boolean;
};

const F = (
  uk: string, ru: string, en: string, short: string, country: string, number: number,
  shirt: string, trim: string, ink: string, extra: Partial<Footballer> = {},
): Footballer => ({ uk, ru, en, short, country, number, shirt, trim, ink, ...extra });

export const FOOTBALLERS: Record<string, Footballer> = {
  messi: F("Ліонель Мессі", "Лионель Месси", "Lionel Messi", "MESSI", "AR", 10, "#75AADB", "#FFFFFF", "#1B2A4A", { pattern: "stripes", legend: true }),
  ronaldo: F("Кріштіану Роналду", "Криштиану Роналду", "Cristiano Ronaldo", "RONALDO", "PT", 7, "#C8102E", "#046A38", "#FFD200", { legend: true }),
  pele: F("Пеле", "Пеле", "Pelé", "PELÉ", "BR", 10, "#FEDD00", "#009739", "#0B3D91", { legend: true }),
  maradona: F("Дієго Марадона", "Диего Марадона", "Diego Maradona", "MARADONA", "AR", 10, "#75AADB", "#FFFFFF", "#1B2A4A", { pattern: "stripes", legend: true }),
  zidane: F("Зінедін Зідан", "Зинедин Зидан", "Zinedine Zidane", "ZIDANE", "FR", 10, "#1E3A8A", "#FFFFFF", "#FFFFFF", { legend: true }),
  ronaldinho: F("Роналдінью", "Роналдиньо", "Ronaldinho", "RONALDINHO", "BR", 10, "#FEDD00", "#009739", "#0B3D91", { legend: true }),
  shevchenko: F("Андрій Шевченко", "Андрей Шевченко", "Andriy Shevchenko", "SHEVCHENKO", "UA", 7, "#FFD500", "#0057B7", "#0057B7", { legend: true }),
  beckham: F("Девід Бекхем", "Дэвид Бекхэм", "David Beckham", "BECKHAM", "GB", 7, "#FFFFFF", "#1D2B5B", "#1D2B5B", { legend: true }),
  buffon: F("Джанлуїджі Буффон", "Джанлуиджи Буффон", "Gianluigi Buffon", "BUFFON", "IT", 1, "#111827", "#0064AA", "#FFFFFF", { legend: true }),
  henry: F("Тьєррі Анрі", "Тьерри Анри", "Thierry Henry", "HENRY", "FR", 12, "#1E3A8A", "#FFFFFF", "#FFFFFF", { legend: true }),
  mbappe: F("Кіліан Мбаппе", "Килиан Мбаппе", "Kylian Mbappé", "MBAPPÉ", "FR", 10, "#1E3A8A", "#C8102E", "#FFFFFF"),
  haaland: F("Ерлінг Голанд", "Эрлинг Холанд", "Erling Haaland", "HAALAND", "NO", 9, "#BA0C2F", "#00205B", "#FFFFFF"),
  neymar: F("Неймар", "Неймар", "Neymar", "NEYMAR JR", "BR", 10, "#FEDD00", "#009739", "#0B3D91"),
  lewandowski: F("Роберт Левандовський", "Роберт Левандовски", "Robert Lewandowski", "LEWANDOWSKI", "PL", 9, "#FFFFFF", "#DC143C", "#DC143C"),
  modric: F("Лука Модрич", "Лука Модрич", "Luka Modrić", "MODRIĆ", "HR", 10, "#FFFFFF", "#E30613", "#171796", { pattern: "checks" }),
  debruyne: F("Кевін Де Брейне", "Кевин Де Брёйне", "Kevin De Bruyne", "DE BRUYNE", "BE", 7, "#C8102E", "#FDDA24", "#FDDA24"),
  salah: F("Мохамед Салах", "Мохамед Салах", "Mohamed Salah", "SALAH", "EG", 10, "#CE1126", "#111111", "#FFFFFF"),
  kane: F("Гаррі Кейн", "Гарри Кейн", "Harry Kane", "KANE", "GB", 9, "#FFFFFF", "#1D2B5B", "#1D2B5B"),
  bellingham: F("Джуд Беллінгем", "Джуд Беллингем", "Jude Bellingham", "BELLINGHAM", "GB", 10, "#FFFFFF", "#1D2B5B", "#1D2B5B"),
  vinicius: F("Вінісіус Жуніор", "Винисиус Жуниор", "Vinícius Júnior", "VINI JR", "BR", 7, "#FEDD00", "#009739", "#0B3D91"),
  yamal: F("Ламін Ямаль", "Ламин Ямаль", "Lamine Yamal", "YAMAL", "ES", 19, "#AA151B", "#F1BF00", "#F1BF00"),
  pedri: F("Педрі", "Педри", "Pedri", "PEDRI", "ES", 8, "#AA151B", "#F1BF00", "#F1BF00"),
  rodri: F("Родрі", "Родри", "Rodri", "RODRI", "ES", 16, "#AA151B", "#F1BF00", "#F1BF00"),
  kvaratskhelia: F("Хвіча Кварацхелія", "Хвича Кварацхелия", "Khvicha Kvaratskhelia", "KVARA", "GE", 7, "#FFFFFF", "#DA291C", "#DA291C"),
  mamardashvili: F("Георгій Мамардашвілі", "Георгий Мамардашвили", "Giorgi Mamardashvili", "MAMARDASHVILI", "GE", 1, "#1F2937", "#DA291C", "#FFFFFF"),
  mudryk: F("Михайло Мудрик", "Михаил Мудрик", "Mykhailo Mudryk", "MUDRYK", "UA", 10, "#FFD500", "#0057B7", "#0057B7"),
  zinchenko: F("Олександр Зінченко", "Александр Зинченко", "Oleksandr Zinchenko", "ZINCHENKO", "UA", 17, "#FFD500", "#0057B7", "#0057B7"),
  dovbyk: F("Артем Довбик", "Артём Довбик", "Artem Dovbyk", "DOVBYK", "UA", 11, "#FFD500", "#0057B7", "#0057B7"),
  ibrahimovic: F("Златан Ібрагімович", "Златан Ибрагимович", "Zlatan Ibrahimović", "IBRAHIMOVIĆ", "SE", 10, "#FECC02", "#006AA7", "#006AA7"),
  suarez: F("Луїс Суарес", "Луис Суарес", "Luis Suárez", "SUÁREZ", "UY", 9, "#5CBFEB", "#111111", "#111111"),
  valverde: F("Федеріко Вальверде", "Федерико Вальверде", "Federico Valverde", "VALVERDE", "UY", 15, "#5CBFEB", "#111111", "#111111"),
  griezmann: F("Антуан Грізманн", "Антуан Гризманн", "Antoine Griezmann", "GRIEZMANN", "FR", 7, "#1E3A8A", "#C8102E", "#FFFFFF"),
  benzema: F("Карім Бензема", "Карим Бензема", "Karim Benzema", "BENZEMA", "FR", 19, "#1E3A8A", "#C8102E", "#FFFFFF"),
  muller: F("Томас Мюллер", "Томас Мюллер", "Thomas Müller", "MÜLLER", "DE", 13, "#FFFFFF", "#111111", "#111111"),
  neuer: F("Мануель Ноєр", "Мануэль Нойер", "Manuel Neuer", "NEUER", "DE", 1, "#16A34A", "#111111", "#FFFFFF"),
  kroos: F("Тоні Кроос", "Тони Кроос", "Toni Kroos", "KROOS", "DE", 8, "#FFFFFF", "#111111", "#111111"),
  musiala: F("Джамал Мусіала", "Джамал Мусиала", "Jamal Musiala", "MUSIALA", "DE", 10, "#FFFFFF", "#111111", "#111111"),
  son: F("Сон Хин Мін", "Сон Хын Мин", "Son Heung-min", "SON", "KR", 7, "#C60C30", "#003478", "#FFFFFF"),
  drogba: F("Дідьє Дрогба", "Дидье Дрогба", "Didier Drogba", "DROGBA", "CI", 11, "#F77F00", "#009E60", "#FFFFFF"),
  etoo: F("Самюель Это'о", "Самюэль Это'о", "Samuel Eto'o", "ETO'O", "CM", 9, "#007A5E", "#FCD116", "#FCD116"),
  osimhen: F("Віктор Осімхен", "Виктор Осимхен", "Victor Osimhen", "OSIMHEN", "NG", 9, "#008751", "#FFFFFF", "#FFFFFF"),
  vandijk: F("Вірджил ван Дейк", "Вирджил ван Дейк", "Virgil van Dijk", "VAN DIJK", "NL", 4, "#FF6600", "#FFFFFF", "#111111"),
  saka: F("Букайо Сака", "Букайо Сака", "Bukayo Saka", "SAKA", "GB", 7, "#FFFFFF", "#1D2B5B", "#1D2B5B"),
  pirlo: F("Андреа Пірло", "Андреа Пирло", "Andrea Pirlo", "PIRLO", "IT", 21, "#0064AA", "#FFFFFF", "#FFFFFF"),
  zahavi: F("Еран Загаві", "Эран Захави", "Eran Zahavi", "ZAHAVI", "IL", 7, "#FFFFFF", "#0038B8", "#0038B8"),
  chicharito: F("Хав'єр «Чичаріто» Ернандес", "Хавьер «Чичарито» Эрнандес", "Javier \"Chicharito\" Hernández", "CHICHARITO", "MX", 14, "#006847", "#CE1126", "#FFFFFF"),
  ochoa: F("Гільєрмо Очоа", "Гильермо Очоа", "Guillermo Ochoa", "OCHOA", "MX", 13, "#111827", "#CE1126", "#FFFFFF"),
  courtois: F("Тібо Куртуа", "Тибо Куртуа", "Thibaut Courtois", "COURTOIS", "BE", 1, "#16A34A", "#111111", "#FFFFFF"),
};

export const FOOTBALL_IDS = Object.keys(FOOTBALLERS);

export function footballerName(id: string, lang: Lang): string | null {
  const f = FOOTBALLERS[id];
  if (!f) return null;
  return lang === "uk" ? f.uk : lang === "ru" ? f.ru : f.en;
}
