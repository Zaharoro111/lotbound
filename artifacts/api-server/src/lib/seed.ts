import { retireLeaderAvatars, seedLeaderAvatars } from "./leaders";
import { seedFootballerAvatars } from "./footballers";
import { PREMIUM_STICKER_ITEMS } from "./stickers";
import { count, eq } from "drizzle-orm";
import {
  db,
  playersTable,
  roomsTable,
  roomChatMessagesTable,
  storeItemsTable,
  donationOrdersTable,
  moderationLogsTable,
  type StoredRoomState,
} from "@workspace/db";
import { createInitialBoard, PLAYER_COLORS } from "./monopoly-engine";
import { logger } from "./logger";

let seededPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      logger.error({ err }, "Failed to seed database");
      throw err;
    });
  }
  return seededPromise;
}

async function runSeed(): Promise<void> {
  await seedRouletteCosmetics();
  await seedLeaderAvatars();
  await retireLeaderAvatars();
  await seedFootballerAvatars();
  await db.insert(storeItemsTable).values(PREMIUM_STICKER_ITEMS.map((i) => ({
    ...i,
    category: "chat_pack",
    isActive: true,
    balanceNote: "Только косметика для чата",
  }))).onConflictDoNothing({ target: storeItemsTable.slug });
  await db.update(storeItemsTable)
    .set({ description: "10 стикеров для общего чата: акула в костюме, которая знает цену каждой улице." })
    .where(eq(storeItemsTable.slug, "chat_pack_tycoon"));
  await db.update(storeItemsTable)
    .set({
      priceUsd: 8.99,
      priceGems: 850,
      description: "30 уровней с бесплатной и премиум-ветками косметики. Выполняй еженедельные задания в комнатах, чтобы получать XP пропуска.",
      balanceNote: "Премиум-ветка открывает только косметические награды",
    })
    .where(eq(storeItemsTable.slug, "season_battle_pass"));
  const [{ value: playerCount }] = await db.select({ value: count() }).from(playersTable);
  if (playerCount > 0) return;

  logger.info("Seeding initial Монополія Онлайн data");

  const insertedPlayers = await db
    .insert(playersTable)
    .values([
      {
        username: "Vladyslav_Admin",
        role: "admin",
        language: "uk",
        coins: 12500,
        gems: 1500,
        xp: 4800,
        level: 14,
        rating: 1890,
        wins: 58,
        gamesPlayed: 84,
        isVip: true,
        vipExpiresAt: new Date(Date.now() + 30 * 86400_000),
        battlePassTier: 18,
        battlePassPremium: true,
        activeTitle: "baron",
        equippedTokenSkin: "token_golden_crown",
        equippedDiceSkin: "dice_obsidian_gold",
        equippedBoardTheme: "board_emerald_lounge",
        equippedAvatarFrame: "frame_gold_laurel",
        ownedItemIds: [1, 2, 4, 6],
      },
      {
        username: "Olena_Mod",
        role: "moderator",
        language: "uk",
        coins: 6400,
        gems: 420,
        xp: 2900,
        level: 9,
        rating: 1620,
        wins: 31,
        gamesPlayed: 49,
        isVip: true,
        vipExpiresAt: new Date(Date.now() + 14 * 86400_000),
        battlePassTier: 11,
        battlePassPremium: false,
        activeTitle: "dealmaker",
      },
      {
        username: "Taras_Magnate",
        role: "player",
        language: "uk",
        coins: 4100,
        gems: 180,
        xp: 3800,
        level: 12,
        rating: 2140,
        wins: 94,
        gamesPlayed: 132,
        isVip: true,
        vipExpiresAt: new Date(Date.now() + 20 * 86400_000),
        battlePassTier: 22,
        battlePassPremium: true,
        activeTitle: "monopolist",
      },
      {
        username: "Daria_Broker",
        role: "player",
        language: "ru",
        coins: 2900,
        gems: 90,
        xp: 2100,
        level: 7,
        rating: 1540,
        wins: 24,
        gamesPlayed: 41,
        isVip: false,
        activeTitle: "strategist",
      },
      {
        username: "Mateo_MX",
        role: "player",
        language: "es-MX",
        coins: 1950,
        gems: 60,
        xp: 1400,
        level: 5,
        rating: 1380,
        wins: 14,
        gamesPlayed: 29,
        isVip: false,
        activeTitle: "landlord",
      },
      {
        username: "Avi_TelAviv",
        role: "player",
        language: "he",
        coins: 3300,
        gems: 250,
        xp: 2600,
        level: 8,
        rating: 1710,
        wins: 41,
        gamesPlayed: 66,
        isVip: true,
        vipExpiresAt: new Date(Date.now() + 10 * 86400_000),
        activeTitle: "tycoon",
      },
    ])
    .returning();

  const admin = insertedPlayers[0];
  const mod = insertedPlayers[1];
  const taras = insertedPlayers[2];

  const insertedItems = await db
    .insert(storeItemsTable)
    .values([
      {
        slug: "vip_pass_30d",
        category: "vip",
        name: "VIP Клуб — 30 днів",
        description: "+15% досвіду та сезонних очок, приватні кімнати з кастомними правилами, золотий бейдж VIP та додатковий щоденний квест.",
        priceUsd: 4.99,
        priceGems: 450,
        gemsReward: 100,
        coinsReward: 10_000_000,
        vipDays: 30,
        isActive: true,
        isPopular: true,
        badgeText: "ХІТ",
        balanceNote: "Без впливу на баланс у рейтингових партіях",
      },
      {
        slug: "season_battle_pass",
        category: "battle_pass",
        name: "Сезонний Пропуск — Преміум",
        description: "30 рівнів із безкоштовною та преміум-гілками косметики. Виконуй щотижневі завдання в кімнатах, щоб отримувати XP пропуску.",
        priceUsd: 8.99,
        priceGems: 850,
        gemsReward: 150,
        coinsReward: 2500,
        vipDays: 0,
        isActive: true,
        isPopular: true,
        badgeText: "СЕЗОН 1",
        balanceNote: "Преміум-гілка відкриває лише косметичні нагороди",
      },
      {
        slug: "gems_starter_pack",
        category: "currency",
        name: "Стартовий сейф — 500 кристалів",
        description: "Внутрішньоігрова валюта для купівлі скінів фішок, тем дошки, кубиків та рамок профілю.",
        priceUsd: 2.99,
        priceGems: 0,
        gemsReward: 500,
        coinsReward: 5_000_000,
        vipDays: 0,
        isActive: true,
        isPopular: false,
        badgeText: "+5 млн монет",
        balanceNote: "Валюта витрачається лише на косметику та кастомні кімнати",
      },
      {
        slug: "gems_magnate_vault",
        category: "currency",
        name: "Сховище Магната — 1600 кристалів",
        description: "Великий запас кристалів із бонусом +25% для повної колекції скінів та сезонних пропусків.",
        priceUsd: 7.99,
        priceGems: 0,
        gemsReward: 1600,
        coinsReward: 20_000_000,
        vipDays: 0,
        isActive: true,
        isPopular: true,
        badgeText: "+25% БОНУС",
        balanceNote: "Жодних переваг у рейтинговому матчі",
      },
      {
        slug: "token_golden_crown",
        category: "token_skin",
        name: "Фішка «Золота Корона»",
        description: "Об'ємна золота фішка з м'яким сяйвом на кожному ході по дошці.",
        priceUsd: 1.99,
        priceGems: 180,
        gemsReward: 0,
        coinsReward: 0,
        vipDays: 0,
        isActive: true,
        isPopular: false,
        badgeText: "КОСМЕТИКА",
        balanceNote: "100% косметичний предмет",
      },
      {
        slug: "dice_obsidian_gold",
        category: "dice_skin",
        name: "Кубики «Обсидіан і Золото»",
        description: "Преміальні темні кубики із золотими гранями та ефектом іскор при дублі.",
        priceUsd: 2.49,
        priceGems: 220,
        gemsReward: 0,
        coinsReward: 0,
        vipDays: 0,
        isActive: true,
        isPopular: true,
        badgeText: "ЕФЕКТ ДУБЛЯ",
        balanceNote: "100% косметичний предмет",
      },
      {
        slug: "board_emerald_lounge",
        category: "board_theme",
        name: "Тема дошки «Смарагдовий Клуб»",
        description: "Класичне темно-смарагдове сукно елітного фінансового клубу із золотим оздобленням.",
        priceUsd: 3.49,
        priceGems: 320,
        gemsReward: 0,
        coinsReward: 0,
        vipDays: 0,
        isActive: true,
        isPopular: false,
        badgeText: "ТЕМА ДОШКИ",
        balanceNote: "Видима у вашому клієнті, не впливає на правила",
      },
      {
        slug: "frame_gold_laurel",
        category: "avatar_frame",
        name: "Рамка «Лавровий Вінець»",
        description: "Анімована золота рамка навколо профілю в лобі, чаті та таблиці лідерів.",
        priceUsd: 1.49,
        priceGems: 140,
        gemsReward: 0,
        coinsReward: 0,
        vipDays: 0,
        isActive: true,
        isPopular: false,
        badgeText: null,
        balanceNote: "100% косметичний предмет",
      },
      {
        slug: "chat_pack_tycoon",
        category: "chat_pack",
        name: "Набір реакцій «Акула Угод»",
        description: "Колекція швидких фінансових реакцій та стильних підписів для ігрового чату під час аукціонів.",
        priceUsd: 1.49,
        priceGems: 120,
        gemsReward: 0,
        coinsReward: 0,
        vipDays: 0,
        isActive: true,
        isPopular: false,
        badgeText: "ЧАТ",
        balanceNote: "100% косметичний предмет",
      },
      {
        slug: "casual_event_reroll",
        category: "casual_boost",
        name: "Перекидання події (фановий буст x3)",
        description: "Дозволяє 1 раз за партію замінити випадкову картку події. Працює ТІЛЬКИ у не-рейтингових дружніх кімнатах.",
        priceUsd: 1.99,
        priceGems: 150,
        gemsReward: 0,
        coinsReward: 500,
        vipDays: 0,
        isActive: true,
        isPopular: false,
        badgeText: "ТІЛЬКИ НЕ-РЕЙТИНГ",
        balanceNote: "Вимкнено у рейтингових іграх для чесного балансу",
      },
    ])
    .returning();

  // Seed active demo room with Vladyslav_Admin + 2 bots using exact Rentoria 42-tile $2M economy
  const activeBoard = createInitialBoard();
  activeBoard[4].ownerPlayerId = 1; // Млинцева (100T -> 6T) owned by Vladyslav_Admin

  const activeRoomState: StoredRoomState = {
    jackpotPool: 0,
    players: [
      {
        id: 1,
        playerId: admin.id,
        username: admin.username,
        isBot: false,
        color: PLAYER_COLORS[0],
        position: 4,
        cash: 1900000,
        debt: 0,
        loanInterestDue: 0,
        inJail: false,
        jailTurns: 0,
        isBankrupt: false,
        isVip: true,
        activeTitle: admin.activeTitle,
        tokenSkin: admin.equippedTokenSkin,
        diceSkin: admin.equippedDiceSkin,
        skipNextTurn: false,
        moveBackwardNextTurn: false,
        moveBackwardOnNextMove: false,
      },
      {
        id: 2,
        playerId: null,
        username: "Riv0LJQWXH",
        isBot: true,
        color: PLAYER_COLORS[1],
        position: 0,
        cash: 2000000,
        debt: 0,
        loanInterestDue: 0,
        inJail: false,
        jailTurns: 0,
        isBankrupt: false,
        isVip: false,
        activeTitle: "broker",
        tokenSkin: "classic_gold",
        diceSkin: "ivory_classic",
        skipNextTurn: false,
        moveBackwardNextTurn: false,
        moveBackwardOnNextMove: false,
      },
      {
        id: 3,
        playerId: null,
        username: "Бот Софія",
        isBot: true,
        color: PLAYER_COLORS[2],
        position: 7,
        cash: 1870000,
        debt: 0,
        loanInterestDue: 0,
        inJail: false,
        jailTurns: 0,
        isBankrupt: false,
        isVip: false,
        activeTitle: "banker",
        tokenSkin: "classic_gold",
        diceSkin: "ivory_classic",
        skipNextTurn: false,
        moveBackwardNextTurn: false,
        moveBackwardOnNextMove: false,
      },
    ],
    board: activeBoard,
    currentTurnGamePlayerId: 1,
    turnPhase: "roll",
    lastDice: [2, 2],
    turnNumber: 2,
    winnerGamePlayerId: null,
    activeAuction: null,
    pendingTrades: [],
    recentEvents: [
      {
        id: 1,
        type: "system",
        text: "Гра розпочалася! Усі гравці отримали 2 000 000$ стартового капіталу.",
        createdAt: new Date(Date.now() - 120_000).toISOString(),
      },
      {
        id: 2,
        type: "buy",
        text: "Vladyslav_Admin купує Млинцева за 100 000$.",
        createdAt: new Date(Date.now() - 60_000).toISOString(),
      },
      {
        id: 3,
        type: "roll",
        text: "Vladyslav_Admin викидає дубль 2:2 і ще раз ходить.",
        createdAt: new Date(Date.now() - 30_000).toISOString(),
      },
    ],
    nextLogId: 4,
    nextTradeId: 1,
  };

  const waitingRoomState: StoredRoomState = {
    jackpotPool: 0,
    players: [
      {
        id: 1,
        playerId: taras.id,
        username: taras.username,
        isBot: false,
        color: PLAYER_COLORS[0],
        position: 0,
        cash: 2000000,
        debt: 0,
        loanInterestDue: 0,
        inJail: false,
        jailTurns: 0,
        isBankrupt: false,
        isVip: true,
        activeTitle: taras.activeTitle,
        tokenSkin: "classic_gold",
        diceSkin: "ivory_classic",
        skipNextTurn: false,
        moveBackwardNextTurn: false,
        moveBackwardOnNextMove: false,
      },
    ],
    board: createInitialBoard(),
    currentTurnGamePlayerId: 1,
    turnPhase: "waiting",
    lastDice: [],
    turnNumber: 0,
    winnerGamePlayerId: null,
    activeAuction: null,
    pendingTrades: [],
    recentEvents: [
      {
        id: 1,
        type: "system",
        text: "Кімнату створено. Очікування гравців (до 5 учасників).",
        createdAt: new Date().toISOString(),
      },
    ],
    nextLogId: 2,
    nextTradeId: 1,
  };

  const [activeRoom] = await db
    .insert(roomsTable)
    .values([
      {
        name: "Київська Біржа #1",
        hostPlayerId: admin.id,
        hostUsername: admin.username,
        status: "playing",
        maxPlayers: 4,
        isPrivate: false,
        isRanked: true,
        startingCash: 2000000,
        creditLimit: 1000000,
        turnTimerSec: 45,
        stateJson: activeRoomState,
      },
      {
        name: "Вечірній Турнір (VIP)",
        hostPlayerId: taras.id,
        hostUsername: taras.username,
        status: "waiting",
        maxPlayers: 5,
        isPrivate: false,
        isRanked: true,
        startingCash: 2000000,
        creditLimit: 1500000,
        turnTimerSec: 45,
        stateJson: waitingRoomState,
      },
      {
        name: "Фінал Тижня #14",
        hostPlayerId: taras.id,
        hostUsername: taras.username,
        status: "finished",
        maxPlayers: 4,
        isPrivate: false,
        isRanked: true,
        startingCash: 2000000,
        creditLimit: 1000000,
        turnTimerSec: 45,
        stateJson: { ...waitingRoomState, turnPhase: "finished" },
        winnerUsername: taras.username,
        winnerNetWorth: 5840000,
        finishedAt: new Date(Date.now() - 3600_000),
      },
    ])
    .returning();

  await db.insert(roomChatMessagesTable).values([
    {
      roomId: activeRoom.id,
      playerId: admin.id,
      username: admin.username,
      isVip: true,
      role: "admin",
      text: "Вітаю у грі! Хто готовий торгуватися за залізниці?",
    },
    {
      roomId: activeRoom.id,
      playerId: mod.id,
      username: mod.username,
      isVip: true,
      role: "moderator",
      text: "Вдалої партії всім! Нагадую про чесну гру в чаті.",
    },
  ]);

  await db.insert(donationOrdersTable).values([
    {
      playerId: taras.id,
      username: taras.username,
      itemId: insertedItems[0].id,
      itemName: insertedItems[0].name,
      paymentMethod: "card_demo",
      amountUsd: 4.99,
      amountGems: 0,
      status: "completed",
    },
    {
      playerId: admin.id,
      username: admin.username,
      itemId: insertedItems[1].id,
      itemName: insertedItems[1].name,
      paymentMethod: "card_demo",
      amountUsd: 6.99,
      amountGems: 0,
      status: "completed",
    },
    {
      playerId: insertedPlayers[5].id,
      username: insertedPlayers[5].username,
      itemId: insertedItems[3].id,
      itemName: insertedItems[3].name,
      paymentMethod: "card_demo",
      amountUsd: 7.99,
      amountGems: 0,
      status: "completed",
    },
  ]);

  await db.insert(moderationLogsTable).values([
    {
      actorUsername: admin.username,
      actorRole: "admin",
      action: "grant_role",
      targetType: "player",
      targetId: String(mod.id),
      details: "Призначено модератором чату та кімнат",
    },
    {
      actorUsername: mod.username,
      actorRole: "moderator",
      action: "store_audit",
      targetType: "store",
      targetId: "all",
      details: "Перевірено донат-вітрину на відсутність pay-to-win у рейтингу",
    },
  ]);
}

function buildAvatarRouletteItems() {
  const countries = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW PS".split(" ");
  const makeItem = (slug: string, name: string, description: string, badgeText: string) => ({
    slug,
    category: "avatar",
    name,
    description,
    priceGems: 0,
    rarity: "common",
    isActive: true,
    isRoulettePrize: false,
    isVipExclusive: false,
    badgeText,
    balanceNote: "Косметический аватар профиля, без игрового преимущества",
  });

  return [
    ...Array.from({ length: 50 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return makeItem(
        `avatar_cat_${number}`,
        `Котик ${number}`,
        "Фотография котика с Wikimedia Commons (свободная лицензия).",
        "КОТИК",
      );
    }),
    ...Array.from({ length: 50 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return makeItem(
        `avatar_gachi_${number}`,
        `Гачи-иконка ${number}`,
        "Оригинальный нарисованный качок: своя поза и свой наряд, без откровенного.",
        "ГАЧИ",
      );
    }),
    ...countries.map((code) => makeItem(
      `avatar_flag_${code.toLowerCase()}`,
      `Флаг ${code}`,
      "Настоящий флаг страны.",
      "ФЛАГ",
    )),
    ...Array.from({ length: 50 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return makeItem(
        `avatar_glyph_${number}`,
        `Загадочный знак ${number}`,
        "Оригинальный символ с руническими и иероглифическими мотивами.",
        "ЗНАК",
      );
    }),
  ];
}

async function seedRouletteCosmetics(): Promise<void> {
  await db.insert(storeItemsTable).values([
    {
      slug: "roulette_common_neon_name",
      category: "nickname_effect",
      name: "Ник «Неоновый импульс»",
      description: "Анимированный бирюзовый градиент для имени в профиле и за игровым столом.",
      priceGems: 150,
      rarity: "common",
      isRoulettePrize: true,
      badgeText: "ОБЫЧНЫЙ",
      balanceNote: "Косметический эффект ника",
    },
    {
      slug: "roulette_common_orbit_avatar",
      category: "avatar_effect",
      name: "Аватар «Орбита»",
      description: "Мягкие световые частицы вращаются вокруг аватара.",
      priceGems: 150,
      rarity: "common",
      isRoulettePrize: true,
      badgeText: "ОБЫЧНЫЙ",
      balanceNote: "Косметический эффект аватара",
    },
    {
      slug: "roulette_rare_aurora_name",
      category: "nickname_effect",
      name: "Ник «Аврора»",
      description: "Переливающаяся анимация северного сияния.",
      priceGems: 260,
      rarity: "rare",
      isRoulettePrize: true,
      badgeText: "РЕДКИЙ",
      balanceNote: "Косметический эффект ника",
    },
    {
      slug: "roulette_rare_starlight_frame",
      category: "avatar_frame",
      name: "Рамка «Звёздный путь»",
      description: "Анимированная рамка с движущимися золотыми звёздами.",
      priceGems: 260,
      rarity: "rare",
      isRoulettePrize: true,
      badgeText: "РЕДКИЙ",
      balanceNote: "Косметическая рамка аватара",
    },
    {
      slug: "roulette_epic_prism_avatar",
      category: "avatar_effect",
      name: "Аватар «Призма»",
      description: "Голографические цветные лучи плавно проходят по аватару.",
      priceGems: 420,
      rarity: "epic",
      isRoulettePrize: true,
      badgeText: "ЭПИЧЕСКИЙ",
      balanceNote: "Косметический эффект аватара",
    },
    {
      slug: "roulette_epic_golden_name",
      category: "nickname_effect",
      name: "Ник «Золотой поток»",
      description: "Живая золотая подсветка для имени.",
      priceGems: 420,
      rarity: "epic",
      isRoulettePrize: true,
      badgeText: "ЭПИЧЕСКИЙ",
      balanceNote: "Косметический эффект ника",
    },
    {
      slug: "roulette_legendary_phoenix_frame",
      category: "avatar_frame",
      name: "Рамка «Феникс»",
      description: "Редкая анимированная рамка с огненными всполохами.",
      priceGems: 800,
      rarity: "legendary",
      isRoulettePrize: true,
      badgeText: "ЛЕГЕНДАРНЫЙ",
      balanceNote: "Косметическая рамка аватара",
    },
    {
      slug: "roulette_legendary_solar_name",
      category: "nickname_effect",
      name: "Ник «Солнечная корона»",
      description: "Легендарный золотой блик проходит по имени.",
      priceGems: 800,
      rarity: "legendary",
      isRoulettePrize: true,
      badgeText: "ЛЕГЕНДАРНЫЙ",
      balanceNote: "Косметический эффект ника",
    },
    {
      slug: "vip_exclusive_celestial_frame",
      category: "avatar_frame",
      name: "VIP-рамка «Небесный зал»",
      description: "Эксклюзивная анимированная рамка, доступная участникам VIP-клуба.",
      priceGems: 950,
      rarity: "epic",
      isVipExclusive: true,
      badgeText: "ТОЛЬКО VIP",
      balanceNote: "Эксклюзивная косметика VIP без игрового преимущества",
    },
    {
      slug: "clan_champion_frame",
      category: "avatar_frame",
      name: "Рамка «Чемпион кланов»",
      description: "Награда участникам клана, занявшего первое место в недельном турнире.",
      priceGems: 0,
      rarity: "legendary",
      isActive: false,
      badgeText: "1 МЕСТО",
      balanceNote: "Выдаётся только за недельный клановый турнир",
    },
    {
      slug: "clan_runnerup_frame",
      category: "avatar_frame",
      name: "Рамка «Серебряный союз»",
      description: "Награда участникам клана, занявшего второе место в недельном турнире.",
      priceGems: 0,
      rarity: "epic",
      isActive: false,
      badgeText: "2 МЕСТО",
      balanceNote: "Выдаётся только за недельный клановый турнир",
    },
    {
      slug: "clan_third_frame",
      category: "avatar_frame",
      name: "Рамка «Бронзовая гвардия»",
      description: "Награда участникам клана, занявшего третье место в недельном турнире.",
      priceGems: 0,
      rarity: "rare",
      isActive: false,
      badgeText: "3 МЕСТО",
      balanceNote: "Выдаётся только за недельный клановый турнир",
    },
    ...buildAvatarRouletteItems(),
  ]).onConflictDoNothing({ target: storeItemsTable.slug });

  await db
    .update(storeItemsTable)
    .set({
      description: "+15% профильного опыта за победу, золотой VIP-бейдж, приватные комнаты с пользовательскими настройками и эксклюзивная косметика. Не влияет на деньги и правила рейтинговых матчей.",
      balanceNote: "Без преимущества в рейтинговой игре; бонус даёт только профильный опыт",
    })
    .where(eq(storeItemsTable.slug, "vip_pass_30d"));
}
