import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";

/** Texts of the Temple page and the temple badge, in every language of the site. */
const en = {
  kicker: "Sanctuary of fortune",
  title: "Temple",
  sub: "Offer gems to the temple. It answers with a blessing or a curse that follows you into every match.",
  altar: "Altar",
  offer_label: "Your offering, in gems",
  duration: "Lasts {h}",
  until: "until {date}",
  button: "Make an offering",
  deciding: "The temple is deciding…",
  blessing: "Temple blessing",
  curse: "Temple curse",
  blessing_desc: "+15% to Start, jackpot and casino winnings",
  curse_desc: "−15% to Start, jackpot and casino winnings",
  active_now: "Active now",
  none_active: "No blessing or curse is on you right now.",
  left: "left",
  replace_warn: "A new offering replaces the current effect.",
  not_enough: "Not enough gems",
  balance: "Your gems",
  rules_title: "How the temple works",
  rule_1: "Each gem buys one hour: 1 gem = 1 hour, 100 gems = 100 hours.",
  rule_2: "Even odds: 50% blessing, 50% curse.",
  rule_3: "A blessing gives +15% for passing Start, taking the jackpot and casino wins. A curse takes 15% off the same.",
  rule_4: "It works in all your matches until the time runs out.",
  table_title: "Temple offerings",
  tab_all: "Everyone",
  tab_mine: "Mine",
  col_player: "Player",
  col_gift: "Offering",
  col_result: "Answer",
  col_time: "Duration",
  empty: "No one has made an offering yet.",
  ok: "Got it",
  u_min: "min", u_h: "h", u_d: "d",
  ago_now: "just now", ago: "ago",
};

type TempleDict = typeof en;
export type TempleKey = keyof TempleDict;

const uk: TempleDict = {
  kicker: "Святилище удачі",
  title: "Храм",
  sub: "Принось храму самоцвіти. Він відповість благословенням або прокляттям, яке діятиме в кожному твоєму матчі.",
  altar: "Вівтар",
  offer_label: "Твій дар, самоцвітів",
  duration: "Діятиме {h}",
  until: "до {date}",
  button: "Принести дар",
  deciding: "Храм вирішує…",
  blessing: "Благословення храму",
  curse: "Прокляття храму",
  blessing_desc: "+15% до Старту, джекпоту й виграшів у казино",
  curse_desc: "−15% до Старту, джекпоту й виграшів у казино",
  active_now: "Зараз діє",
  none_active: "Зараз на тобі немає ні благословення, ні прокляття.",
  left: "залишилось",
  replace_warn: "Новий дар замінить поточний ефект.",
  not_enough: "Недостатньо самоцвітів",
  balance: "Твої самоцвіти",
  rules_title: "Як працює храм",
  rule_1: "Кожен самоцвіт — година дії: 1 самоцвіт = 1 година, 100 самоцвітів = 100 годин.",
  rule_2: "Шанс рівний: 50% благословення, 50% прокляття.",
  rule_3: "Благословення дає +15% за проходження Старту, джекпот і виграші в казино. Прокляття забирає 15% з того самого.",
  rule_4: "Діє в усіх твоїх матчах, доки не скінчиться час.",
  table_title: "Дари храму",
  tab_all: "Усі",
  tab_mine: "Мої",
  col_player: "Гравець",
  col_gift: "Дар",
  col_result: "Відповідь",
  col_time: "Тривалість",
  empty: "Поки ніхто не приносив дарів.",
  ok: "Зрозуміло",
  u_min: "хв", u_h: "год", u_d: "д",
  ago_now: "щойно", ago: "тому",
};

const ru: TempleDict = {
  kicker: "Святилище удачи",
  title: "Храм",
  sub: "Приноси храму кристаллы. Он ответит благословением или проклятием, которое будет действовать в каждом твоём матче.",
  altar: "Алтарь",
  offer_label: "Твой дар, кристаллов",
  duration: "Будет действовать {h}",
  until: "до {date}",
  button: "Принести дар",
  deciding: "Храм решает…",
  blessing: "Благословение храма",
  curse: "Проклятие храма",
  blessing_desc: "+15% к Старту, джекпоту и выигрышам в казино",
  curse_desc: "−15% к Старту, джекпоту и выигрышам в казино",
  active_now: "Сейчас действует",
  none_active: "Сейчас на тебе нет ни благословения, ни проклятия.",
  left: "осталось",
  replace_warn: "Новый дар заменит текущий эффект.",
  not_enough: "Недостаточно кристаллов",
  balance: "Твои кристаллы",
  rules_title: "Как работает храм",
  rule_1: "Каждый кристалл — час действия: 1 кристалл = 1 час, 100 кристаллов = 100 часов.",
  rule_2: "Шанс равный: 50% благословение, 50% проклятие.",
  rule_3: "Благословение даёт +15% за прохождение Старта, джекпот и выигрыши в казино. Проклятие отнимает 15% от того же.",
  rule_4: "Действует во всех твоих матчах, пока не закончится время.",
  table_title: "Дары храму",
  tab_all: "Все",
  tab_mine: "Мои",
  col_player: "Игрок",
  col_gift: "Дар",
  col_result: "Ответ",
  col_time: "Длительность",
  empty: "Пока никто не приносил даров.",
  ok: "Понятно",
  u_min: "мин", u_h: "ч", u_d: "д",
  ago_now: "только что", ago: "назад",
};

const he: TempleDict = {
  kicker: "מקדש המזל",
  title: "מקדש",
  sub: "הקרב יהלומים למקדש. הוא יענה בברכה או בקללה שתלווה אותך בכל משחק.",
  altar: "מזבח",
  offer_label: "המנחה שלך, ביהלומים",
  duration: "בתוקף {h}",
  until: "עד {date}",
  button: "הקרב מנחה",
  deciding: "המקדש מחליט…",
  blessing: "ברכת המקדש",
  curse: "קללת המקדש",
  blessing_desc: "‎+15% לזכיות בהתחלה, בג׳קפוט ובקזינו",
  curse_desc: "‎−15% לזכיות בהתחלה, בג׳קפוט ובקזינו",
  active_now: "פעיל עכשיו",
  none_active: "אין עליך כרגע ברכה או קללה.",
  left: "נותרו",
  replace_warn: "מנחה חדשה מחליפה את האפקט הנוכחי.",
  not_enough: "אין מספיק יהלומים",
  balance: "היהלומים שלך",
  rules_title: "איך המקדש עובד",
  rule_1: "כל יהלום קונה שעה: יהלום 1 = שעה, 100 יהלומים = 100 שעות.",
  rule_2: "סיכוי שווה: 50% ברכה, 50% קללה.",
  rule_3: "ברכה נותנת ‎+15% על מעבר בהתחלה, ג׳קפוט וזכיות בקזינו. קללה מורידה 15% מאותם סכומים.",
  rule_4: "פועל בכל המשחקים שלך עד שהזמן נגמר.",
  table_title: "מנחות למקדש",
  tab_all: "כולם",
  tab_mine: "שלי",
  col_player: "שחקן",
  col_gift: "מנחה",
  col_result: "תשובה",
  col_time: "משך",
  empty: "עדיין אף אחד לא הקריב מנחה.",
  ok: "הבנתי",
  u_min: "דק׳", u_h: "שע׳", u_d: "ימ׳",
  ago_now: "עכשיו", ago: "לפני",
};

const ka: TempleDict = {
  kicker: "იღბლის სავანე",
  title: "ტაძარი",
  sub: "შესწირე ტაძარს ძვირფასი ქვები. ის გიპასუხებს კურთხევით ან წყევლით, რომელიც ყველა მატჩში გაგყვება.",
  altar: "საკურთხეველი",
  offer_label: "შენი შესაწირი, ქვებში",
  duration: "მოქმედებს {h}",
  until: "{date}-მდე",
  button: "შესაწირის მიტანა",
  deciding: "ტაძარი წყვეტს…",
  blessing: "ტაძრის კურთხევა",
  curse: "ტაძრის წყევლა",
  blessing_desc: "+15% სტარტზე, ჯეკპოტსა და კაზინოს მოგებაზე",
  curse_desc: "−15% სტარტზე, ჯეკპოტსა და კაზინოს მოგებაზე",
  active_now: "ახლა მოქმედებს",
  none_active: "ახლა შენზე არც კურთხევაა და არც წყევლა.",
  left: "დარჩა",
  replace_warn: "ახალი შესაწირი ჩაანაცვლებს მიმდინარე ეფექტს.",
  not_enough: "ქვები არ გყოფნის",
  balance: "შენი ქვები",
  rules_title: "როგორ მუშაობს ტაძარი",
  rule_1: "ყოველი ქვა — ერთი საათი: 1 ქვა = 1 საათი, 100 ქვა = 100 საათი.",
  rule_2: "თანაბარი შანსი: 50% კურთხევა, 50% წყევლა.",
  rule_3: "კურთხევა გაძლევს +15%-ს სტარტის გავლისთვის, ჯეკპოტსა და კაზინოს მოგებაზე. წყევლა იმავეს 15%-ით ამცირებს.",
  rule_4: "მოქმედებს შენს ყველა მატჩში, სანამ დრო არ ამოიწურება.",
  table_title: "ტაძრის შესაწირები",
  tab_all: "ყველა",
  tab_mine: "ჩემი",
  col_player: "მოთამაშე",
  col_gift: "შესაწირი",
  col_result: "პასუხი",
  col_time: "ხანგრძლივობა",
  empty: "ჯერ არავის მიუტანია შესაწირი.",
  ok: "გასაგებია",
  u_min: "წთ", u_h: "სთ", u_d: "დღ",
  ago_now: "ახლახან", ago: "წინ",
};

const es: TempleDict = {
  kicker: "Santuario de la suerte",
  title: "Templo",
  sub: "Ofrece gemas al templo. Te responderá con una bendición o una maldición que te acompañará en cada partida.",
  altar: "Altar",
  offer_label: "Tu ofrenda, en gemas",
  duration: "Dura {h}",
  until: "hasta {date}",
  button: "Hacer ofrenda",
  deciding: "El templo está decidiendo…",
  blessing: "Bendición del templo",
  curse: "Maldición del templo",
  blessing_desc: "+15% en la Salida, el jackpot y las ganancias del casino",
  curse_desc: "−15% en la Salida, el jackpot y las ganancias del casino",
  active_now: "Activo ahora",
  none_active: "Ahora no tienes ninguna bendición ni maldición.",
  left: "restan",
  replace_warn: "Una nueva ofrenda reemplaza el efecto actual.",
  not_enough: "No tienes suficientes gemas",
  balance: "Tus gemas",
  rules_title: "Cómo funciona el templo",
  rule_1: "Cada gema compra una hora: 1 gema = 1 hora, 100 gemas = 100 horas.",
  rule_2: "Probabilidad pareja: 50% bendición, 50% maldición.",
  rule_3: "La bendición da +15% al pasar por la Salida, al ganar el jackpot y en el casino. La maldición quita 15% de lo mismo.",
  rule_4: "Funciona en todas tus partidas hasta que se acabe el tiempo.",
  table_title: "Ofrendas al templo",
  tab_all: "Todos",
  tab_mine: "Mías",
  col_player: "Jugador",
  col_gift: "Ofrenda",
  col_result: "Respuesta",
  col_time: "Duración",
  empty: "Nadie ha hecho una ofrenda todavía.",
  ok: "Entendido",
  u_min: "min", u_h: "h", u_d: "d",
  ago_now: "ahora", ago: "hace",
};

const DICTS: Record<Lang, TempleDict> = { uk, ru, en, he, ka, "es-MX": es };

export function useTempleT() {
  const { lang } = useI18n();
  const d = DICTS[lang] ?? en;
  const tt = (key: TempleKey, vars?: Record<string, string>) => {
    let s = d[key];
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
    return s;
  };
  /** "3 d 4 h", "5 h 10 min", "40 min". */
  const span = (ms: number) => {
    const minutes = Math.max(0, Math.round(ms / 60_000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const mins = minutes % 60;
    if (days > 0) return hours > 0 ? `${days} ${d.u_d} ${hours} ${d.u_h}` : `${days} ${d.u_d}`;
    if (hours > 0) return mins > 0 ? `${hours} ${d.u_h} ${mins} ${d.u_min}` : `${hours} ${d.u_h}`;
    return `${Math.max(1, mins)} ${d.u_min}`;
  };
  const ago = (iso: string) => {
    const ms = Date.now() - Date.parse(iso);
    if (ms < 90_000) return d.ago_now;
    return lang === "he" || lang === "es-MX" ? `${d.ago} ${span(ms)}` : `${span(ms)} ${d.ago}`;
  };
  return { tt, span, ago, lang };
}
