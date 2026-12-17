import { storeItemsTable, db } from "@workspace/db";

/**
 * Footballer avatars ("Football wheel"): a jersey in the player's national colours with his
 * number and name. They come only from the football wheel. The client draws them (lib/footballers.ts).
 */
export const FOOTBALL_PREFIX = "avatar_football_";
export const isFootballSlug = (slug: string) => slug.startsWith(FOOTBALL_PREFIX);

/** [id, Russian name, legend of the game] — keep in step with the client's list. */
export const FOOTBALLERS: [string, string, boolean][] = [
  ["messi", "Лионель Месси", true],
  ["ronaldo", "Криштиану Роналду", true],
  ["pele", "Пеле", true],
  ["maradona", "Диего Марадона", true],
  ["zidane", "Зинедин Зидан", true],
  ["ronaldinho", "Роналдиньо", true],
  ["shevchenko", "Андрей Шевченко", true],
  ["beckham", "Дэвид Бекхэм", true],
  ["buffon", "Джанлуиджи Буффон", true],
  ["henry", "Тьерри Анри", true],
  ["mbappe", "Килиан Мбаппе", false],
  ["haaland", "Эрлинг Холанд", false],
  ["neymar", "Неймар", false],
  ["lewandowski", "Роберт Левандовски", false],
  ["modric", "Лука Модрич", false],
  ["debruyne", "Кевин Де Брёйне", false],
  ["salah", "Мохамед Салах", false],
  ["kane", "Гарри Кейн", false],
  ["bellingham", "Джуд Беллингем", false],
  ["vinicius", "Винисиус Жуниор", false],
  ["yamal", "Ламин Ямаль", false],
  ["pedri", "Педри", false],
  ["rodri", "Родри", false],
  ["kvaratskhelia", "Хвича Кварацхелия", false],
  ["mamardashvili", "Георгий Мамардашвили", false],
  ["mudryk", "Михаил Мудрик", false],
  ["zinchenko", "Александр Зинченко", false],
  ["dovbyk", "Артём Довбик", false],
  ["ibrahimovic", "Златан Ибрагимович", false],
  ["suarez", "Луис Суарес", false],
  ["valverde", "Федерико Вальверде", false],
  ["griezmann", "Антуан Гризманн", false],
  ["benzema", "Карим Бензема", false],
  ["muller", "Томас Мюллер", false],
  ["neuer", "Мануэль Нойер", false],
  ["kroos", "Тони Кроос", false],
  ["musiala", "Джамал Мусиала", false],
  ["son", "Сон Хын Мин", false],
  ["drogba", "Дидье Дрогба", false],
  ["etoo", "Самюэль Это'о", false],
  ["osimhen", "Виктор Осимхен", false],
  ["vandijk", "Вирджил ван Дейк", false],
  ["saka", "Букайо Сака", false],
  ["pirlo", "Андреа Пирло", false],
  ["zahavi", "Эран Захави", false],
  ["chicharito", "Хавьер «Чичарито» Эрнандес", false],
  ["ochoa", "Гильермо Очоа", false],
  ["courtois", "Тибо Куртуа", false],
];

export async function seedFootballerAvatars(): Promise<void> {
  const rows = FOOTBALLERS.map(([id, name, legend]) => ({
    slug: `${FOOTBALL_PREFIX}${id}`,
    category: "avatar",
    name,
    description: "Футболка игрока в цветах его сборной, с номером и именем.",
    priceGems: 0,
    rarity: legend ? "legendary" : "epic",
    isActive: true,
    isRoulettePrize: false,
    isVipExclusive: false,
    badgeText: "ФУТБОЛ",
    balanceNote: "Косметический аватар профиля, без игрового преимущества",
  }));
  await db.insert(storeItemsTable).values(rows).onConflictDoNothing({ target: storeItemsTable.slug });
}
