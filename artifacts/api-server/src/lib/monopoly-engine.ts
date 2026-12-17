import type {
  StoredBoardTile,
  StoredEventCard,
  StoredGamePlayer,
  StoredRoomState,
  StoredTradeOffer,
} from "@workspace/db";

export const PLAYER_COLORS = ["#22C55E", "#EF4444", "#3B82F6", "#F5C518", "#A855F7", "#06B6D4", "#EC4899"];

export interface TitleDefinition {
  key: string;
  minRating: number;
  minWins: number;
  rarity: "common" | "rare" | "epic" | "legendary";
}

export const TITLES_CATALOG: TitleDefinition[] = [
  { key: "rookie", minRating: 0, minWins: 0, rarity: "common" },
  { key: "landlord", minRating: 1050, minWins: 1, rarity: "common" },
  { key: "broker", minRating: 1120, minWins: 3, rarity: "common" },
  { key: "auctioneer", minRating: 1200, minWins: 5, rarity: "common" },
  { key: "banker", minRating: 1280, minWins: 8, rarity: "rare" },
  { key: "dealmaker", minRating: 1350, minWins: 12, rarity: "rare" },
  { key: "night_owl", minRating: 1420, minWins: 16, rarity: "rare" },
  { key: "strategist", minRating: 1500, minWins: 22, rarity: "rare" },
  { key: "high_roller", minRating: 1580, minWins: 28, rarity: "epic" },
  { key: "tycoon", minRating: 1660, minWins: 35, rarity: "epic" },
  { key: "magnate", minRating: 1750, minWins: 45, rarity: "epic" },
  { key: "baron", minRating: 1850, minWins: 55, rarity: "epic" },
  { key: "oracle", minRating: 1950, minWins: 70, rarity: "legendary" },
  { key: "monopolist", minRating: 2100, minWins: 90, rarity: "legendary" },
  { key: "legend", minRating: 2250, minWins: 120, rarity: "legendary" },
  { key: "emperor", minRating: 2500, minWins: 160, rarity: "legendary" },
];

export const BOARD_SIZE = 42;
export const CASINO_MAX_BET = 500000;
export const JAIL_VISIT_FEE = 50000;
/** Bail to leave jail early, and the price once the free tries are used up. */
export const JAIL_RELEASE_FEE = 200000;
/** Turns a jailed player may try to roll a double for free. */
export const JAIL_FREE_TRIES = 3;

/** The jailed player used every free try: the next turn starts with paying bail. */
export function mustPayJailRelease(gp: StoredGamePlayer): boolean {
  return gp.inJail && gp.jailTurns >= JAIL_FREE_TRIES;
}

/** Pay the bail (confirmed with a button) and leave jail; the player then rolls as usual. */
export function payJailRelease(state: StoredRoomState, gp: StoredGamePlayer): { ok: boolean; error?: string } {
  if (state.currentTurnGamePlayerId !== gp.id || state.turnPhase !== "roll") {
    return { ok: false, error: "Вийти з в'язниці можна на початку свого ходу" };
  }
  if (!gp.inJail) return { ok: false, error: "Ви не у в'язниці" };
  if (!spendCash(gp, JAIL_RELEASE_FEE)) {
    return { ok: false, error: `Потрібно ${fmtUsd(JAIL_RELEASE_FEE)}. Візьміть кредит або закладіть активи.` };
  }
  gp.inJail = false;
  gp.jailTurns = 0;
  addLog(state, "event", `${gp.username} сплачує ${fmtUsd(JAIL_RELEASE_FEE)} і виходить з в'язниці.`);
  return { ok: true };
}
const JACKPOT_RENT_SHARE = 0.1;
export type CasinoColor = "red" | "black" | "green";

const TILE_LABELS_UK: Record<string, string> = {
  tile_go: "Старт",
  tile_pizzeria: "Піцерія",
  tile_tax_1: "Податок",
  tile_burgers: "Бургерна",
  tile_pancakes: "Млинцева",
  tile_skip: "Пропуск",
  tile_guild_1: "Ливарна гільдія",
  tile_atelier: "Ательє",
  tile_hatshop: "Капелюшна",
  tile_event_1: "Подія",
  tile_shoes: "Взуттєвий цех",
  tile_bakery: "Кондитерська",
  tile_icecream: "Кафе-морозиво",
  tile_jail: "В'язниця",
  tile_bookstore: "Книгарня",
  tile_flowers: "Квітковий салон",
  tile_petshop: "Зоомагазин",
  tile_guild_2: "Хлібна гільдія",
  tile_post: "Поштова служба",
  tile_event_2: "Подія",
  tile_courier: "Кур'єрська служба",
  tile_casino: "Казино",
  tile_cinema: "Кінотеатр",
  tile_tax_2: "Податок",
  tile_bowling: "Боулінг-клуб",
  tile_esports: "Кіберарена",
  tile_back: "Назад",
  tile_guild_3: "Агро гільдія",
  tile_concrete: "Бетонний завод",
  tile_foundry: "Ливарний цех",
  tile_event_3: "Подія",
  tile_rolling_mill: "Прокатний стан",
  tile_hotel: "Гранд-готель",
  tile_restaurant: "Ресторан-люкс",
  tile_vacation: "Відпустка",
  tile_robotics: "Робототехніка",
  tile_microchips: "Мікрочіпи",
  tile_quantum: "Квантова лабораторія",
  tile_guild_4: "Морська гільдія",
  tile_auction_house: "Аукціонний дім",
  tile_tax_3: "Податок",
  tile_antiques: "Антикваріат",
  tile_property_gamble: "Жереб нерухомості",
  tile_jackpot: "Джекпот",
};

function tileLabel(tile: StoredBoardTile | undefined): string {
  return tile ? TILE_LABELS_UK[tile.key] ?? tile.key : "невідома клітинка";
}

/**
 * Exact 42-tile Rentoria board (14x9 widescreen perimeter):
 * Top: 0 (Start) .. 13 (Jail)
 * Right: 14 .. 20, 21 (Casino)
 * Bottom: 22 .. 33, 34 (Vacation)
 * Left: 35 .. 41
 */
export function createInitialBoard(): StoredBoardTile[] {
  const defs: Array<Omit<StoredBoardTile, "ownerPlayerId" | "houses" | "isMortgaged">> = [
    // TOP ROW (0..13)
    { index: 0, key: "tile_go", type: "go", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 1, key: "tile_pizzeria", type: "property", colorGroup: "fastfood", price: 100000, baseRent: 6000, houseCost: 90000 },
    { index: 2, key: "tile_tax_1", type: "tax", colorGroup: "special", price: 100000, baseRent: 100000, houseCost: 0 },
    { index: 3, key: "tile_burgers", type: "property", colorGroup: "fastfood", price: 100000, baseRent: 6000, houseCost: 90000 },
    { index: 4, key: "tile_pancakes", type: "property", colorGroup: "fastfood", price: 100000, baseRent: 6000, houseCost: 90000 },
    { index: 5, key: "tile_skip", type: "skip", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 6, key: "tile_guild_1", type: "railroad", colorGroup: "guild", price: 250000, baseRent: 25000, houseCost: 0 },
    { index: 7, key: "tile_atelier", type: "property", colorGroup: "fashion", price: 130000, baseRent: 8000, houseCost: 117000 },
    { index: 8, key: "tile_hatshop", type: "property", colorGroup: "fashion", price: 130000, baseRent: 8000, houseCost: 117000 },
    { index: 9, key: "tile_event_1", type: "event", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 10, key: "tile_shoes", type: "property", colorGroup: "fashion", price: 130000, baseRent: 8000, houseCost: 117000 },
    { index: 11, key: "tile_bakery", type: "property", colorGroup: "sweets", price: 150000, baseRent: 9000, houseCost: 135000 },
    { index: 12, key: "tile_icecream", type: "property", colorGroup: "sweets", price: 150000, baseRent: 9000, houseCost: 135000 },
    { index: 13, key: "tile_jail", type: "jail", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },

    // RIGHT COLUMN (14..20)
    { index: 14, key: "tile_bookstore", type: "property", colorGroup: "retail", price: 180000, baseRent: 11000, houseCost: 162000 },
    { index: 15, key: "tile_flowers", type: "property", colorGroup: "retail", price: 180000, baseRent: 11000, houseCost: 162000 },
    { index: 16, key: "tile_petshop", type: "property", colorGroup: "retail", price: 180000, baseRent: 11000, houseCost: 162000 },
    { index: 17, key: "tile_guild_2", type: "railroad", colorGroup: "guild", price: 250000, baseRent: 25000, houseCost: 0 },
    { index: 18, key: "tile_post", type: "property", colorGroup: "logistics", price: 260000, baseRent: 16000, houseCost: 234000 },
    { index: 19, key: "tile_event_2", type: "event", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 20, key: "tile_courier", type: "property", colorGroup: "logistics", price: 260000, baseRent: 16000, houseCost: 234000 },

    // BOTTOM-RIGHT CORNER (21) & BOTTOM ROW (22..33)
    { index: 21, key: "tile_casino", type: "casino", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 22, key: "tile_cinema", type: "property", colorGroup: "entertainment", price: 320000, baseRent: 19000, houseCost: 288000 },
    { index: 23, key: "tile_tax_2", type: "tax", colorGroup: "special", price: 150000, baseRent: 150000, houseCost: 0 },
    { index: 24, key: "tile_bowling", type: "property", colorGroup: "entertainment", price: 320000, baseRent: 19000, houseCost: 288000 },
    { index: 25, key: "tile_esports", type: "property", colorGroup: "entertainment", price: 320000, baseRent: 19000, houseCost: 288000 },
    { index: 26, key: "tile_back", type: "back", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 27, key: "tile_guild_3", type: "railroad", colorGroup: "guild", price: 250000, baseRent: 25000, houseCost: 0 },
    { index: 28, key: "tile_concrete", type: "property", colorGroup: "industry", price: 350000, baseRent: 21000, houseCost: 315000 },
    { index: 29, key: "tile_foundry", type: "property", colorGroup: "industry", price: 350000, baseRent: 21000, houseCost: 315000 },
    { index: 30, key: "tile_event_3", type: "event", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 31, key: "tile_rolling_mill", type: "property", colorGroup: "industry", price: 350000, baseRent: 21000, houseCost: 315000 },
    { index: 32, key: "tile_hotel", type: "property", colorGroup: "hospitality", price: 400000, baseRent: 24000, houseCost: 360000 },
    { index: 33, key: "tile_restaurant", type: "property", colorGroup: "hospitality", price: 400000, baseRent: 24000, houseCost: 360000 },

    // BOTTOM-LEFT CORNER (34) & LEFT COLUMN (35..41)
    { index: 34, key: "tile_vacation", type: "free_parking", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 35, key: "tile_robotics", type: "property", colorGroup: "tech", price: 450000, baseRent: 27000, houseCost: 405000 },
    { index: 36, key: "tile_microchips", type: "property", colorGroup: "tech", price: 450000, baseRent: 27000, houseCost: 405000 },
    { index: 37, key: "tile_quantum", type: "property", colorGroup: "tech", price: 450000, baseRent: 27000, houseCost: 405000 },
    { index: 38, key: "tile_guild_4", type: "railroad", colorGroup: "guild", price: 250000, baseRent: 25000, houseCost: 0 },
    { index: 39, key: "tile_auction_house", type: "property", colorGroup: "luxury", price: 550000, baseRent: 33000, houseCost: 495000 },
    { index: 40, key: "tile_tax_3", type: "tax", colorGroup: "special", price: 200000, baseRent: 200000, houseCost: 0 },
    { index: 41, key: "tile_antiques", type: "property", colorGroup: "luxury", price: 550000, baseRent: 33000, houseCost: 495000 },
  ];

  return defs.map((d) => ({
    ...d,
    ownerPlayerId: null,
    houses: 0,
    isMortgaged: false,
  }));
}

export function createPropertyGambleBoard(): StoredBoardTile[] {
  return createInitialBoard().map((tile) => {
    if (tile.type === "tax") {
      return { ...tile, key: "tile_property_gamble", type: "property_gamble" };
    }
    if (tile.index === 34 && tile.type === "free_parking") {
      return { ...tile, key: "tile_jackpot", type: "jackpot" };
    }
    return ["event", "back", "skip"].includes(tile.type)
      ? { ...tile, key: "tile_property_gamble", type: "property_gamble" }
      : tile;
  });
}

function fmtUsd(n: number): string {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")}$`;
}

/** Money for passing Start in this room's mode. */
export function startBonus(state: StoredRoomState): number {
  return state.rules?.startBonus ?? 200000;
}

/** Temple effect: blessed players get 15% more from Start, the jackpot and casino wins; cursed players 15% less. */
export const TEMPLE_EFFECT_PERCENT = 15;

export function templeMultiplier(gp: StoredGamePlayer, now = Date.now()): number {
  const effect = gp.templeEffect;
  if (!effect || gp.isBot || !(Date.parse(effect.until) > now)) return 1;
  return effect.kind === "blessing" ? 1 + TEMPLE_EFFECT_PERCENT / 100 : 1 - TEMPLE_EFFECT_PERCENT / 100;
}

/** Applies the temple effect to a payout; returns the amount and a note for the game log ("" if none). */
export function templePayout(gp: StoredGamePlayer, amount: number): { amount: number; note: string } {
  const m = templeMultiplier(gp);
  if (m === 1 || amount <= 0) return { amount, note: "" };
  const adjusted = Math.round(amount * m);
  return {
    amount: adjusted,
    note: m > 1 ? ` (благословення храму +${TEMPLE_EFFECT_PERCENT}%)` : ` (прокляття храму −${TEMPLE_EFFECT_PERCENT}%)`,
  };
}

function applyPropertyGamble(state: StoredRoomState, gp: StoredGamePlayer): void {
  const assetTypes = new Set(["property", "railroad", "utility"]);
  const assets = state.board.filter((tile) => assetTypes.has(tile.type));
  const ownAssets = assets.filter((tile) => tile.ownerPlayerId === gp.id);
  const unownedAssets = assets.filter((tile) => tile.ownerPlayerId === null);
  const eligibleOpponentIds = new Set(
    state.players.filter((player) => player.id !== gp.id && !player.isBankrupt).map((player) => player.id),
  );
  const opponentAssets = assets.filter((tile) => tile.ownerPlayerId !== null && eligibleOpponentIds.has(tile.ownerPlayerId));
  const possibleOutcomes: Array<"lose" | "gift" | "steal"> = [];
  if (ownAssets.length > 0) possibleOutcomes.push("lose");
  if (unownedAssets.length > 0) possibleOutcomes.push("gift");
  if (opponentAssets.length > 0) possibleOutcomes.push("steal");

  if (possibleOutcomes.length === 0) {
    addLog(state, "event", `${gp.username} тягне «Жребій нерухомості», але доступних клітинок уже немає.`);
    return;
  }

  const outcome = possibleOutcomes[Math.floor(Math.random() * possibleOutcomes.length)];
  if (outcome === "lose") {
    const tile = ownAssets[Math.floor(Math.random() * ownAssets.length)];
    tile.ownerPlayerId = null;
    tile.houses = 0;
    tile.isMortgaged = false;
    addLog(state, "event", `${gp.username} за жеребом втрачає «${tileLabel(tile)}». Клітинка повертається банку.`);
    return;
  }

  if (outcome === "gift") {
    const tile = unownedAssets[Math.floor(Math.random() * unownedAssets.length)];
    tile.ownerPlayerId = gp.id;
    addLog(state, "event", `${gp.username} отримує від банку в подарунок «${tileLabel(tile)}»!`);
    return;
  }

  const tile = opponentAssets[Math.floor(Math.random() * opponentAssets.length)];
  const previousOwner = state.players.find((player) => player.id === tile.ownerPlayerId);
  tile.ownerPlayerId = gp.id;
  addLog(
    state,
    "event",
    `${gp.username} за жеребом забирає «${tileLabel(tile)}» у ${previousOwner?.username ?? "суперника"}!`,
  );
}

export function addLog(
  state: StoredRoomState,
  type: "roll" | "buy" | "rent" | "auction" | "loan" | "trade" | "event" | "system",
  text: string,
  eventCard?: StoredEventCard,
): void {
  state.recentEvents.unshift({
    id: state.nextLogId++,
    type,
    text,
    createdAt: new Date().toISOString(),
    ...(eventCard ? { eventCard } : {}),
  });
  if (state.recentEvents.length > 50) {
    state.recentEvents = state.recentEvents.slice(0, 50);
  }
}

function canBuildOnLowestGroupLevel(board: StoredBoardTile[], tile: StoredBoardTile): boolean {
  const group = board.filter(
    (candidate) =>
      candidate.type === "property" &&
      candidate.colorGroup === tile.colorGroup &&
      candidate.ownerPlayerId === tile.ownerPlayerId,
  );
  return group.length > 0 && tile.houses === Math.min(...group.map((candidate) => candidate.houses));
}

export function ownsFullColorGroup(
  board: StoredBoardTile[],
  gamePlayerId: number,
  colorGroup: string,
): boolean {
  if (["special", "guild", "railroad", "utility"].includes(colorGroup)) return false;
  const groupTiles = board.filter((t) => t.colorGroup === colorGroup);
  return groupTiles.length > 0 && groupTiles.every((t) => t.ownerPlayerId === gamePlayerId && !t.isMortgaged);
}

/**
 * Exact Rentoria Rent Ladder (verified from Млинцева 100 000$ card):
 * - Base rent: 6 000$ (6% of price)
 * - Monopoly (0 branches): 2x = 12 000$
 * - Level 1: 5x = 30 000$
 * - Level 2: 15x = 90 000$
 * - Level 3: 45x = 270 000$
 * - Level 4: 90x = 540 000$
 * - Level 5: 135x = 810 000$
 */
export function calculateRent(
  board: StoredBoardTile[],
  tile: StoredBoardTile,
  _diceSum: number,
): number {
  if (tile.ownerPlayerId === null || tile.isMortgaged) return 0;

  if (tile.type === "railroad") {
    const ownedCount = board.filter(
      (t) => t.type === "railroad" && t.ownerPlayerId === tile.ownerPlayerId && !t.isMortgaged,
    ).length;
    return 25000 * Math.pow(2, Math.max(0, ownedCount - 1));
  }

  if (tile.type === "property") {
    if (tile.houses > 0) {
      const multipliers = [2, 5, 15, 45, 90, 135];
      return tile.baseRent * (multipliers[Math.min(tile.houses, 5)] ?? 135);
    }
    const isMonopoly = ownsFullColorGroup(board, tile.ownerPlayerId, tile.colorGroup);
    return isMonopoly ? tile.baseRent * 2 : tile.baseRent;
  }

  return 0;
}

export type PendingLandingCharge = {
  type: "rent" | "tax";
  amount: number;
  recipientUsername: string | null;
};

function spendCash(gp: StoredGamePlayer, amount: number): boolean {
  if (!Number.isSafeInteger(amount) || amount < 0 || gp.cash < amount) return false;
  gp.cash -= amount;
  return true;
}

function spendAvailableCash(gp: StoredGamePlayer, amount: number): number {
  const paid = Math.min(Math.max(0, gp.cash), Math.max(0, amount));
  gp.cash = Math.max(0, gp.cash - paid);
  return paid;
}

export function getPendingLandingCharge(
  state: StoredRoomState,
  gp: StoredGamePlayer | undefined,
): PendingLandingCharge | null {
  if (!gp || state.turnPhase !== "action") return null;
  const tile = state.board[gp.position];
  if (!tile) return null;
  if (tile.type === "tax") {
    return { type: "tax", amount: tile.price, recipientUsername: null };
  }
  if (
    ["property", "railroad", "utility"].includes(tile.type) &&
    tile.ownerPlayerId != null &&
    tile.ownerPlayerId !== gp.id &&
    !tile.isMortgaged
  ) {
    const owner = state.players.find((player) => player.id === tile.ownerPlayerId);
    if (!owner || owner.isBankrupt) return null;
    const amount = calculateRent(state.board, tile, state.lastDice.reduce((sum, value) => sum + value, 0));
    return amount > 0 ? { type: "rent", amount, recipientUsername: owner.username } : null;
  }
  return null;
}

export function canDeclareBankruptcyForCharge(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  chargeAmount: number,
  creditLimit: number,
): boolean {
  const availableCredit = Math.max(0, creditLimit - gp.debt);
  const mortgageValue = state.board
    .filter((tile) => tile.ownerPlayerId === gp.id && !tile.isMortgaged && tile.houses === 0)
    .reduce((sum, tile) => sum + Math.floor(tile.price * 0.5), 0);
  return gp.cash < chargeAmount && gp.cash + availableCredit + mortgageValue < chargeAmount;
}

export function declarePlayerBankruptcy(state: StoredRoomState, gp: StoredGamePlayer): void {
  if (gp.isBankrupt) return;
  gp.cash = 0;
  gp.isBankrupt = true;
  for (const tile of state.board) {
    if (tile.ownerPlayerId === gp.id) {
      tile.ownerPlayerId = null;
      tile.houses = 0;
      tile.isMortgaged = false;
    }
  }
  addLog(state, "system", `${gp.username} оголосив банкрутство. Усі активи повернуто банку.`);

  const alive = state.players.filter((player) => !player.isBankrupt);
  if (alive.length === 1) {
    state.winnerGamePlayerId = alive[0].id;
    state.turnPhase = "finished";
    addLog(state, "system", `${alive[0].username} перемагає у партії!`);
  } else {
    state.turnPhase = "end_turn";
  }
}

export function payLandingCharge(
  state: StoredRoomState,
  gp: StoredGamePlayer,
): { ok: boolean; error?: string } {
  const charge = getPendingLandingCharge(state, gp);
  if (!charge) return { ok: false, error: "No rent or tax payment is pending" };
  if (!spendCash(gp, charge.amount)) {
    return { ok: false, error: "Недостатньо коштів. Спочатку скористайтеся кредитом або заставою активів." };
  }

  let jackpotContribution = 0;
  if (charge.type === "rent") {
    const tile = state.board[gp.position];
    const owner = tile && state.players.find((player) => player.id === tile.ownerPlayerId);
    if (state.board.some((boardTile) => boardTile.type === "jackpot")) {
      jackpotContribution = Math.floor(charge.amount * (state.rules?.jackpotShare ?? JACKPOT_RENT_SHARE));
      state.jackpotPool = Math.max(0, state.jackpotPool ?? 0) + jackpotContribution;
    }
    if (owner && !owner.isBankrupt) owner.cash += charge.amount - jackpotContribution;
  }
  addLog(
    state,
    "rent",
    charge.type === "tax"
      ? `${gp.username} підтверджує оплату Податку ${fmtUsd(charge.amount)}.`
      : jackpotContribution > 0
        ? `${gp.username} сплачує оренду ${fmtUsd(charge.amount)}: ${fmtUsd(jackpotContribution)} до джекпоту, ${fmtUsd(charge.amount - jackpotContribution)} гравцю ${charge.recipientUsername}.`
        : `${gp.username} підтверджує оренду ${fmtUsd(charge.amount)} гравцю ${charge.recipientUsername}.`,
  );

  const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
  state.turnPhase = isDouble && !gp.inJail ? "roll" : "end_turn";
  return { ok: true };
}

const EVENT_CARDS = [
  {
    key: "city_express",
    title: "Міський експрес",
    description: "Телепорт на «Старт» і бонус 200 000$.",
    effect: "start",
  },
  {
    key: "lottery_ticket",
    title: "Щасливий квиток",
    description: "50% шанс виграти 300 000$; інакше сплати штраф 100 000$.",
    effect: "lottery",
  },
  {
    key: "investor_dividend",
    title: "Дивіденди інвестора",
    description: "Міський фонд переказує на рахунок 150 000$.",
    effect: "cash",
    cashDelta: 150000,
  },
  {
    key: "branch_repair",
    title: "Терміновий ремонт",
    description: "Несподівані витрати на філію: сплати 100 000$.",
    effect: "cash",
    cashDelta: -100000,
  },
  {
    key: "casino_route",
    title: "Таємний маршрут",
    description: "Телепорт до Казино. Можна зробити ставку до 500 000$.",
    effect: "casino",
  },
] as const;

function shuffledEventCardKeys(): string[] {
  const keys: string[] = EVENT_CARDS.map((card) => card.key);
  for (let i = keys.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  return keys;
}

function applyEventCard(state: StoredRoomState, gp: StoredGamePlayer, card: (typeof EVENT_CARDS)[number]): void {
  let description: string = card.description;
  if (card.effect === "start") {
    gp.position = 0;
    const start = templePayout(gp, startBonus(state));
    gp.cash += start.amount;
    if (start.note) description = `${description} Старт: +${fmtUsd(start.amount)}${start.note}.`;
  } else if (card.effect === "lottery") {
    if (Math.random() < 0.5) {
      gp.cash += 300000;
      description = "Лотерея принесла виграш 300 000$!";
    } else {
      const paid = spendAvailableCash(gp, 100000);
      description = `Не пощастило: сплачено штраф ${fmtUsd(paid)} з 100 000$.`;
    }
  } else if (card.effect === "cash") {
    if (card.cashDelta < 0) {
      const paid = spendAvailableCash(gp, Math.abs(card.cashDelta));
      description = `${card.title}: сплачено ${fmtUsd(paid)} з ${fmtUsd(Math.abs(card.cashDelta))}.`;
    } else {
      gp.cash += card.cashDelta;
    }
  } else {
    gp.position = 21;
  }

  state.pendingEventCardChoice = undefined;
  addLog(
    state,
    "event",
    `${gp.username} відкриває картку «${card.title}». ${description}`,
    { key: card.key, title: card.title, description, playerId: gp.id },
  );
  if (card.effect === "casino") {
    state.turnPhase = "action";
    return;
  }
  checkBankruptcy(state, gp);
  if (state.turnPhase !== "finished") {
    const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
    state.turnPhase = isDouble ? "roll" : "end_turn";
  }
}

export function chooseEventCardForPlayer(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  slot: number,
): { ok: boolean; error?: string } {
  const pending = state.pendingEventCardChoice;
  if (state.turnPhase !== "event_card_choice" || !pending || pending.playerId !== gp.id) {
    return { ok: false, error: "No event card choice is pending for this player" };
  }
  if (!Number.isInteger(slot) || slot < 0 || slot >= pending.cardKeys.length) {
    return { ok: false, error: "Invalid face-down card selection" };
  }
  const selectedKey = pending.cardKeys[slot];
  const selectedCard = EVENT_CARDS.find((card) => card.key === selectedKey);
  if (!selectedCard) {
    return { ok: false, error: "Selected card is no longer available" };
  }
  applyEventCard(state, gp, selectedCard);
  return { ok: true };
}

export function calculateNetWorth(state: StoredRoomState, gp: StoredGamePlayer): number {
  const assetValue = state.board
    .filter((t) => t.ownerPlayerId === gp.id)
    .reduce((sum, t) => sum + (t.isMortgaged ? Math.floor(t.price * 0.5) : t.price) + t.houses * t.houseCost, 0);
  return gp.cash + assetValue - gp.debt;
}

export function checkBankruptcy(state: StoredRoomState, gp: StoredGamePlayer): void {
  if (gp.cash < 0) declarePlayerBankruptcy(state, gp);
}

export function rollDiceForPlayer(state: StoredRoomState, gp: StoredGamePlayer): void {
  const boardLen = state.board.length || BOARD_SIZE;
  const override = state.nextRollOverride?.gamePlayerId === gp.id ? state.nextRollOverride : undefined;
  if (override) delete state.nextRollOverride;
  const validPairs = override && Number.isInteger(override.total) && override.total >= 2 && override.total <= 12
    ? Array.from({ length: 6 }, (_, index) => index + 1)
        .map((first) => [first, override.total - first] as const)
        .filter((pair) => pair[1] >= 1 && pair[1] <= 6)
    : [];
  const chosenPair = validPairs.length > 0 ? validPairs[Math.floor(Math.random() * validPairs.length)] : undefined;
  const d1 = chosenPair?.[0] ?? Math.floor(Math.random() * 6) + 1;
  const d2 = chosenPair?.[1] ?? Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2;
  const isDouble = d1 === d2;
  state.lastDice = [d1, d2];
  // Each roll of a turn (a double gives another) allows one more branch to be built.
  state.rollsThisTurn = (state.rollsThisTurn ?? 0) + 1;
  if (state.rollsThisTurn > 1) gp.lastBuildTurnNumber = undefined;

  if (gp.inJail) {
    if (isDouble) {
      gp.inJail = false;
      gp.jailTurns = 0;
      addLog(state, "roll", `${gp.username} викидає дубль ${d1}:${d2} і виходить з в'язниці безкоштовно!`);
    } else {
      gp.jailTurns += 1;
      const left = Math.max(0, JAIL_FREE_TRIES - gp.jailTurns);
      addLog(
        state,
        "roll",
        left > 0
          ? `${gp.username} викидає ${d1}:${d2} і залишається у в'язниці. Спроб на дубль: ${left}.`
          : `${gp.username} викидає ${d1}:${d2}. Спроби вичерпано: наступного ходу треба сплатити ${fmtUsd(JAIL_RELEASE_FEE)}.`,
      );
      state.turnPhase = "end_turn";
      return;
    }
  }

  const oldPos = gp.position;
  const moveBackward = gp.moveBackwardOnNextMove === true;
  gp.moveBackwardOnNextMove = false;
  let newPos = (oldPos + (moveBackward ? -sum : sum) + boardLen) % boardLen;
  gp.position = newPos;

  if (!moveBackward && newPos < oldPos) {
    const start = templePayout(gp, startBonus(state));
    gp.cash += start.amount;
    if (gp.debt > 0) {
      const interest = Math.ceil(gp.debt * 0.1);
      const paidInterest = spendAvailableCash(gp, interest);
      gp.loanInterestDue = interest;
      addLog(
        state,
        "loan",
        `${gp.username} пройшов Старт (+${fmtUsd(start.amount)}${start.note}) і сплатив відсотки за кредитом (-${fmtUsd(paidInterest)} з ${fmtUsd(interest)}).`,
      );
    } else {
      addLog(state, "roll", `${gp.username} пройшов Старт і отримав +${fmtUsd(start.amount)}${start.note}.`);
    }
  }

  let tile = state.board[newPos];
  addLog(
    state,
    "roll",
    `${gp.username} викидає ${d1} і ${d2} та рухається ${moveBackward ? "назад" : "вперед"} на ${sum} клітинок до «${tileLabel(tile)}».`,
  );

  if (tile.type === "back") {
    gp.moveBackwardNextTurn = true;
    addLog(state, "event", `${gp.username} зупиняється на «Назад». Наступний хід буде у зворотному напрямку.`);
  }

  if (tile.type === "skip") {
    gp.skipNextTurn = true;
    addLog(state, "event", `${gp.username} зупиняється на «Пропуск» і пропустить наступний свій хід.`);
    state.turnPhase = "end_turn";
    return;
  }

  if (tile.type === "property_gamble") {
    applyPropertyGamble(state, gp);
    if (state.turnPhase !== "finished") {
      state.turnPhase = isDouble && !gp.inJail ? "roll" : "end_turn";
    }
    return;
  }

  if (tile.type === "casino") {
    addLog(state, "event", `${gp.username} потрапляє до Казино. Оберіть колір і суму ставки.`);
    state.turnPhase = "action";
    return;
  }

  if (tile.type === "jackpot") {
    const prize = Math.max(0, state.jackpotPool ?? 0);
    if (prize > 0) {
      const won = templePayout(gp, prize);
      gp.cash += won.amount;
      // A cursed player's lost 15% stays in the pool for the next winner.
      state.jackpotPool = Math.max(0, prize - won.amount);
      addLog(
        state,
        "event",
        state.jackpotPool > 0
          ? `${gp.username} забирає джекпот ${fmtUsd(won.amount)}${won.note}! У фонді лишається ${fmtUsd(state.jackpotPool)}.`
          : `${gp.username} забирає джекпот ${fmtUsd(won.amount)}${won.note}! Призовий фонд обнулено.`,
      );
    } else {
      addLog(state, "event", `${gp.username} потрапляє на Джекпот, але призовий фонд поки порожній.`);
    }
    if (state.turnPhase !== "finished") {
      state.turnPhase = isDouble && !gp.inJail ? "roll" : "end_turn";
    }
    return;
  }

  if (tile.type === "jail" && oldPos !== 13) {
    const paid = spendAvailableCash(gp, JAIL_VISIT_FEE);
    addLog(
      state,
      "event",
      `${gp.username} сплачує штраф за зупинку у В'язниці: ${fmtUsd(paid)} з ${fmtUsd(JAIL_VISIT_FEE)}.`,
    );
    checkBankruptcy(state, gp);
    if (state.turnPhase !== "finished") state.turnPhase = isDouble ? "roll" : "end_turn";
    return;
  }

  if (tile.type === "go_to_jail") {
    gp.position = 13;
    gp.inJail = true;
    gp.jailTurns = 0;
    addLog(state, "event", `${gp.username} відправляється до В'язниці!`);
    state.turnPhase = "end_turn";
    return;
  }

  if (tile.type === "tax") {
    addLog(state, "rent", `${gp.username} має сплатити Податок ${fmtUsd(tile.price)}. Підтвердіть оплату.`);
    state.turnPhase = "action";
    return;
  }

  if (tile.type === "chance" || tile.type === "event") {
    const pendingChoice = { playerId: gp.id, cardKeys: shuffledEventCardKeys() };
    state.pendingEventCardChoice = pendingChoice;
    state.turnPhase = "event_card_choice";
    if (gp.isBot) {
      const choiceSlot = Math.floor(Math.random() * pendingChoice.cardKeys.length);
      chooseEventCardForPlayer(state, gp, choiceSlot);
    } else {
      addLog(state, "event", `${gp.username} обирає одну з п'яти закритих карток Події.`);
    }
    return;
  }

  if (tile.type === "property" || tile.type === "railroad" || tile.type === "utility") {
    if (tile.ownerPlayerId === null) {
      addLog(state, "system", `${gp.username} думає над купівлею «${tileLabel(tile)}».`);
      state.turnPhase = "action";
      return;
    }
    if (tile.ownerPlayerId !== gp.id && !tile.isMortgaged) {
      const owner = state.players.find((p) => p.id === tile.ownerPlayerId);
      const rent = calculateRent(state.board, tile, sum);
      if (owner && !owner.isBankrupt && rent > 0) {
        addLog(state, "rent", `${gp.username} має сплатити оренду ${fmtUsd(rent)} гравцю ${owner.username}. Підтвердіть оплату.`);
        state.turnPhase = "action";
        return;
      }
    }
  }

  if (state.turnPhase !== "finished") {
    if (isDouble && !gp.inJail) {
      addLog(state, "roll", `${gp.username} ще раз ходить (дубль ${d1}:${d2})!`);
      state.turnPhase = "roll";
    } else {
      state.turnPhase = "end_turn";
    }
  }
}

export function placeCasinoBet(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  color: CasinoColor,
  amount: number,
): { ok: boolean; error?: string } {
  if (state.turnPhase !== "action" || state.board[gp.position]?.type !== "casino") {
    return { ok: false, error: "You are not choosing a casino bet" };
  }
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > CASINO_MAX_BET) {
    return { ok: false, error: `Ставка має бути від 1 до ${fmtUsd(CASINO_MAX_BET)}` };
  }
  if (!["red", "black", "green"].includes(color)) {
    return { ok: false, error: "Оберіть червоний, чорний або зелений колір" };
  }
  if (gp.cash < amount) {
    return { ok: false, error: "Недостатньо готівки для ставки" };
  }

  const result = (["red", "black", "green"] as CasinoColor[])[Math.floor(Math.random() * 3)];
  const colorNames: Record<CasinoColor, string> = { red: "червоне", black: "чорне", green: "зелене" };
  if (!spendCash(gp, amount)) return { ok: false, error: "Недостатньо готівки для ставки" };

  if (result === color) {
    const payout = templePayout(gp, amount * (result === "green" ? 3 : 2));
    gp.cash += payout.amount;
    addLog(
      state,
      "event",
      `${gp.username} ставить ${fmtUsd(amount)} на ${colorNames[color]}. Випало ${colorNames[result]} — виплата ${fmtUsd(payout.amount)}${payout.note}.`,
    );
  } else {
    addLog(
      state,
      "event",
      `${gp.username} ставить ${fmtUsd(amount)} на ${colorNames[color]}. Випало ${colorNames[result]} — ставка програла.`,
    );
  }

  checkBankruptcy(state, gp);
  if ((state.turnPhase as string) !== "finished") {
    const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
    state.turnPhase = isDouble && !gp.inJail ? "roll" : "end_turn";
  }
  return { ok: true };
}

export function buyCurrentTile(state: StoredRoomState, gp: StoredGamePlayer): { ok: boolean; error?: string } {
  const tile = state.board[gp.position];
  if (!tile || !["property", "railroad", "utility"].includes(tile.type)) {
    return { ok: false, error: "This tile cannot be purchased" };
  }
  if (tile.ownerPlayerId !== null) {
    return { ok: false, error: "Tile is already owned" };
  }
  if (gp.cash < tile.price) {
    return { ok: false, error: "Недостатньо готівки. Оформіть банківський кредит або виставте на аукціон." };
  }

  if (!spendCash(gp, tile.price)) {
    return { ok: false, error: "Недостатньо готівки для купівлі" };
  }
  tile.ownerPlayerId = gp.id;
  addLog(state, "buy", `${gp.username} купує «${tileLabel(tile)}» за ${fmtUsd(tile.price)}.`);

  const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
  if (isDouble && !gp.inJail) {
    addLog(state, "roll", `${gp.username} ще раз ходить.`);
    state.turnPhase = "roll";
  } else {
    state.turnPhase = "end_turn";
  }
  return { ok: true };
}

export function startAuction(state: StoredRoomState, tileIndex: number): { ok: boolean; error?: string } {
  const tile = state.board[tileIndex];
  if (!tile || tile.ownerPlayerId !== null || tile.price <= 0) {
    return { ok: false, error: "Tile cannot be auctioned" };
  }
  const startPrice = Math.max(20000, Math.floor(tile.price * 0.4));
  const minIncrement = 20000;
  state.activeAuction = {
    tileIndex: tile.index,
    tileKey: tile.key,
    currentBid: startPrice,
    highestBidderId: null,
    highestBidderName: null,
    minIncrement,
    endsAt: new Date(Date.now() + 30_000).toISOString(),
  };
  state.turnPhase = "auction";
  addLog(state, "auction", `Стартував аукціон за «${tileLabel(tile)}» від ${fmtUsd(startPrice)}!`);

  const bots = state.players.filter((p) => p.isBot && !p.isBankrupt && p.cash >= startPrice + minIncrement);
  if (bots.length > 0) {
    const bidder = bots[Math.floor(Math.random() * bots.length)];
    const botBid = Math.min(Math.floor(tile.price * 0.8), startPrice + minIncrement);
    if (bidder.cash >= botBid) {
      state.activeAuction.currentBid = botBid;
      state.activeAuction.highestBidderId = bidder.id;
      state.activeAuction.highestBidderName = bidder.username;
      addLog(state, "auction", `${bidder.username} робить ставку ${fmtUsd(botBid)}.`);
    }
  }
  return { ok: true };
}

export function placeBid(
  state: StoredRoomState,
  bidder: StoredGamePlayer,
  amount: number,
): { ok: boolean; error?: string } {
  const auction = state.activeAuction;
  if (!auction || state.turnPhase !== "auction") {
    return { ok: false, error: "No active auction" };
  }
  const minRequired = auction.highestBidderId ? auction.currentBid + auction.minIncrement : auction.currentBid;
  if (amount < minRequired) {
    return { ok: false, error: `Мінімальна ставка: ${fmtUsd(minRequired)}` };
  }
  if (bidder.cash < amount) {
    return { ok: false, error: "Недостатньо готівки для ставки" };
  }

  auction.currentBid = amount;
  auction.highestBidderId = bidder.id;
  auction.highestBidderName = bidder.username;
  addLog(state, "auction", `${bidder.username} піднімає ставку до ${fmtUsd(amount)}!`);

  // Strong bots answer a person's bid while the tile is still worth more to them.
  const tile = state.board[auction.tileIndex];
  if (!bidder.isBot && tile) {
    const next = amount + auction.minIncrement;
    const rival = state.players
      .filter((p) => isStrongBot(p) && !p.isBankrupt && p.cash >= next + 100000)
      .map((p) => ({ p, value: strongBotTileValue(state, p, tile) }))
      .filter((c) => c.value >= next)
      .sort((a, b) => b.value - a.value)[0];
    if (rival) {
      auction.currentBid = next;
      auction.highestBidderId = rival.p.id;
      auction.highestBidderName = rival.p.username;
      addLog(state, "auction", `${rival.p.username} перебиває: ${fmtUsd(next)}.`);
    }
  }
  return { ok: true };
}

export function resolveActiveAuction(state: StoredRoomState): { ok: boolean; error?: string } {
  const auction = state.activeAuction;
  if (!auction || state.turnPhase !== "auction") {
    return { ok: false, error: "No active auction" };
  }

  const tile = state.board[auction.tileIndex];
  if (auction.highestBidderId !== null) {
    const winner = state.players.find((p) => p.id === auction.highestBidderId);
    if (winner && tile && spendCash(winner, auction.currentBid)) {
      tile.ownerPlayerId = winner.id;
      addLog(state, "auction", `${winner.username} виграє аукціон за ${fmtUsd(auction.currentBid)}!`);
    } else {
      addLog(state, "auction", `Аукціон скасовано: переможець більше не має достатньо готівки.`);
    }
  } else {
    addLog(state, "auction", `Аукціон завершено без ставок.`);
  }

  state.activeAuction = null;
  state.turnPhase = "end_turn";
  return { ok: true };
}

export function buildHouseOnTile(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  tileIndex: number,
): { ok: boolean; error?: string } {
  if (
    state.currentTurnGamePlayerId !== gp.id ||
    state.turnPhase === "waiting" ||
    state.turnPhase === "finished"
  ) {
    return { ok: false, error: "Будувати можна лише під час свого ходу" };
  }
  if (gp.lastBuildTurnNumber === state.turnNumber) {
    return { ok: false, error: "За один кидок можна побудувати лише одну філію. Дубль дає ще одну." };
  }
  const tile = state.board[tileIndex];
  if (!tile || tile.type !== "property" || tile.ownerPlayerId !== gp.id) {
    return { ok: false, error: "Ви не володієте цією клітинкою" };
  }
  if (tile.isMortgaged) {
    return { ok: false, error: "Не можна будувати на закладеному бізнесі" };
  }
  if (!ownsFullColorGroup(state.board, gp.id, tile.colorGroup)) {
    return { ok: false, error: "Спочатку зберіть усі об'єкти цієї кольорової групи" };
  }
  if (!canBuildOnLowestGroupLevel(state.board, tile)) {
    return { ok: false, error: "Будуйте рівномірно: спочатку підвищуйте об'єкт із найнижчим рівнем у групі" };
  }
  if (tile.houses >= 5) {
    return { ok: false, error: "Досягнуто максимальний 5 рівень філій" };
  }
  if (gp.cash < tile.houseCost) {
    return { ok: false, error: `Потрібно ${fmtUsd(tile.houseCost)} для будівництва філії` };
  }

  if (!spendCash(gp, tile.houseCost)) {
    return { ok: false, error: `Потрібно ${fmtUsd(tile.houseCost)} для будівництва філії` };
  }
  tile.houses += 1;
  gp.lastBuildTurnNumber = state.turnNumber;
  addLog(state, "buy", `${gp.username} будує філію ${tile.houses} рівня на «${tileLabel(tile)}» (-${fmtUsd(tile.houseCost)}).`);
  return { ok: true };
}

export function toggleMortgageTile(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  tileIndex: number,
): { ok: boolean; error?: string } {
  const tile = state.board[tileIndex];
  if (!tile || tile.ownerPlayerId !== gp.id) {
    return { ok: false, error: "Ви не володієте цією клітинкою" };
  }
  if (tile.houses > 0) {
    return { ok: false, error: "Не можна закласти актив із побудованими філіями" };
  }

  if (!tile.isMortgaged) {
    const payout = Math.floor(tile.price * 0.5);
    tile.isMortgaged = true;
    gp.cash += payout;
    addLog(state, "loan", `${gp.username} закладає «${tileLabel(tile)}» і отримує +${fmtUsd(payout)}.`);
  } else {
    const cost = Math.ceil(tile.price * 0.55);
    if (gp.cash < cost) {
      return { ok: false, error: `Потрібно ${fmtUsd(cost)} для викупу із застави` };
    }
    tile.isMortgaged = false;
    if (!spendCash(gp, cost)) return { ok: false, error: `Потрібно ${fmtUsd(cost)} для викупу із застави` };
    addLog(state, "loan", `${gp.username} викупає «${tileLabel(tile)}» із застави за ${fmtUsd(cost)}.`);
  }
  return { ok: true };
}

export function takeLoan(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  amount: number,
  creditLimit: number,
): { ok: boolean; error?: string } {
  if (gp.debt + amount > creditLimit) {
    return { ok: false, error: `Перевищено кредитний ліміт (доступно ${fmtUsd(Math.max(0, creditLimit - gp.debt))})` };
  }
  gp.debt += amount;
  gp.cash += amount;
  addLog(state, "loan", `${gp.username} бере кредит у банку на ${fmtUsd(amount)} (борг: ${fmtUsd(gp.debt)}).`);
  return { ok: true };
}

export function repayLoan(
  state: StoredRoomState,
  gp: StoredGamePlayer,
  amount: number,
): { ok: boolean; error?: string } {
  const payAmount = Math.min(amount, gp.debt);
  if (payAmount <= 0) {
    return { ok: false, error: "Активного боргу немає" };
  }
  if (gp.cash < payAmount) {
    return { ok: false, error: "Недостатньо готівки для погашення" };
  }
  if (!spendCash(gp, payAmount)) return { ok: false, error: "Недостатньо готівки для погашення" };
  gp.debt -= payAmount;
  addLog(state, "loan", `${gp.username} погашає ${fmtUsd(payAmount)} кредиту (залишок: ${fmtUsd(gp.debt)}).`);
  return { ok: true };
}

export function proposeTrade(
  state: StoredRoomState,
  fromPlayer: StoredGamePlayer,
  toPlayer: StoredGamePlayer,
  offerCash: number,
  offerTileIndices: number[],
  requestCash: number,
  requestTileIndices: number[],
): { ok: boolean; error?: string } {
  if (fromPlayer.id === toPlayer.id) return { ok: false, error: "Cannot trade with yourself" };
  if (fromPlayer.cash < offerCash) return { ok: false, error: "Not enough cash to offer" };

  for (const idx of offerTileIndices) {
    const t = state.board[idx];
    if (!t || t.ownerPlayerId !== fromPlayer.id) return { ok: false, error: `You do not own tile #${idx}` };
  }
  for (const idx of requestTileIndices) {
    const t = state.board[idx];
    if (!t || t.ownerPlayerId !== toPlayer.id) return { ok: false, error: `Target does not own tile #${idx}` };
  }

  const trade: StoredTradeOffer = {
    id: state.nextTradeId++,
    fromGamePlayerId: fromPlayer.id,
    fromUsername: fromPlayer.username,
    toGamePlayerId: toPlayer.id,
    toUsername: toPlayer.username,
    offerCash,
    offerTileIndices,
    requestCash,
    requestTileIndices,
    status: "pending",
  };
  state.pendingTrades.push(trade);
  addLog(state, "trade", `${fromPlayer.username} пропонує угоду гравцю ${toPlayer.username}.`);

  if (toPlayer.isBot) {
    const offerValue =
      offerCash + offerTileIndices.reduce((s, i) => s + (state.board[i]?.price ?? 0), 0);
    const requestValue =
      requestCash + requestTileIndices.reduce((s, i) => s + (state.board[i]?.price ?? 0), 0);
    // A strong bot never hands over a tile that would complete someone's set, and wants a premium.
    const givesAwaySet = isStrongBot(toPlayer) && requestTileIndices.some((i) => {
      const t = state.board[i];
      if (!t || t.type !== "property") return false;
      return state.board.every((g) => g.type !== "property" || g.colorGroup !== t.colorGroup || g.index === i || g.ownerPlayerId === fromPlayer.id);
    });
    const premium = isStrongBot(toPlayer) ? 1.3 : 0.95;
    const accept = !givesAwaySet && offerValue >= requestValue * premium && toPlayer.cash >= requestCash;
    respondTrade(state, trade.id, toPlayer.id, accept);
  }

  return { ok: true };
}

export function respondTrade(
  state: StoredRoomState,
  tradeId: number,
  responderId: number,
  accept: boolean,
): { ok: boolean; error?: string } {
  const trade = state.pendingTrades.find((t) => t.id === tradeId && t.status === "pending");
  if (!trade) return { ok: false, error: "Trade offer not found" };
  if (trade.toGamePlayerId !== responderId) return { ok: false, error: "Not authorized" };

  if (!accept) {
    trade.status = "declined";
    addLog(state, "trade", `${trade.toUsername} відхиляє угоду від ${trade.fromUsername}.`);
    return { ok: true };
  }

  const fromP = state.players.find((p) => p.id === trade.fromGamePlayerId);
  const toP = state.players.find((p) => p.id === trade.toGamePlayerId);
  if (!fromP || !toP) return { ok: false, error: "Player missing" };
  if (fromP.cash < trade.offerCash || toP.cash < trade.requestCash) {
    trade.status = "declined";
    return { ok: false, error: "Insufficient cash" };
  }
  // The offer may be old: every promised tile must still belong to the side giving it,
  // otherwise one side would pay for something it no longer gets.
  const stillOwned =
    !fromP.isBankrupt &&
    !toP.isBankrupt &&
    trade.offerTileIndices.every((idx) => state.board[idx]?.ownerPlayerId === fromP.id) &&
    trade.requestTileIndices.every((idx) => state.board[idx]?.ownerPlayerId === toP.id);
  if (!stillOwned) {
    trade.status = "declined";
    addLog(state, "trade", `Угоду між ${fromP.username} та ${toP.username} скасовано: активи вже змінили власника.`);
    return { ok: false, error: "Trade is out of date: some of its assets changed owner" };
  }

  if (!spendCash(fromP, trade.offerCash) || !spendCash(toP, trade.requestCash)) {
    trade.status = "declined";
    return { ok: false, error: "Insufficient cash" };
  }
  fromP.cash += trade.requestCash;
  toP.cash += trade.offerCash;

  for (const idx of trade.offerTileIndices) {
    if (state.board[idx]?.ownerPlayerId === fromP.id) {
      state.board[idx].ownerPlayerId = toP.id;
    }
  }
  for (const idx of trade.requestTileIndices) {
    if (state.board[idx]?.ownerPlayerId === toP.id) {
      state.board[idx].ownerPlayerId = fromP.id;
    }
  }

  trade.status = "accepted";
  addLog(state, "trade", `Угоду між ${fromP.username} та ${toP.username} укладено!`);
  return { ok: true };
}

const isStrongBot = (gp: StoredGamePlayer | undefined) => !!gp && gp.isBot && gp.botLevel === "strong";

/**
 * What a tile is worth to a strong bot: its price, more if it completes or extends
 * the bot's colour set, and more again if it stops an opponent from completing one.
 */
export function strongBotTileValue(state: StoredRoomState, bot: StoredGamePlayer, tile: StoredBoardTile): number {
  let value = tile.price;
  if (tile.type !== "property") return Math.round(value * 1.1);
  const group = state.board.filter((t) => t.type === "property" && t.colorGroup === tile.colorGroup && t.index !== tile.index);
  const mine = group.filter((t) => t.ownerPlayerId === bot.id).length;
  if (group.length > 0 && mine === group.length) value *= 1.8;
  else if (mine > 0) value *= 1.3;
  const owners = new Set(group.map((t) => t.ownerPlayerId));
  if (group.length > 0 && owners.size === 1 && !owners.has(null) && !owners.has(bot.id)) value *= 1.5;
  return Math.round(value);
}

/** Offers to buy the one tile that stands between a strong bot and a full colour set. Asks each owner once per tile. */
function strongBotSeekSet(state: StoredRoomState, bot: StoredGamePlayer): void {
  for (const tile of state.board) {
    if (tile.type !== "property" || tile.ownerPlayerId === null || tile.ownerPlayerId === bot.id || tile.houses > 0) continue;
    const group = state.board.filter((t) => t.type === "property" && t.colorGroup === tile.colorGroup);
    if (group.length < 2 || !group.every((t) => t.index === tile.index || t.ownerPlayerId === bot.id)) continue;
    const owner = state.players.find((p) => p.id === tile.ownerPlayerId);
    if (!owner || owner.isBankrupt) continue;
    const askedBefore = state.pendingTrades.some(
      (tr) => tr.fromGamePlayerId === bot.id && tr.toGamePlayerId === owner.id && tr.requestTileIndices.includes(tile.index),
    );
    if (askedBefore) continue;
    const offer = Math.round((tile.price * 1.7) / 10000) * 10000;
    if (bot.cash < offer + 200000) continue;
    proposeTrade(state, bot, owner, offer, [], 0, [tile.index]);
    return;
  }
}

/** Mortgages tiles outside any complete set to pay for houses on a set that is still thin. */
function strongBotFundBuilding(state: StoredRoomState, bot: StoredGamePlayer): void {
  const thinSet = state.board.find(
    (t) => t.type === "property" && t.ownerPlayerId === bot.id && !t.isMortgaged && t.houses < 3 &&
      ownsFullColorGroup(state.board, bot.id, t.colorGroup),
  );
  if (!thinSet) return;
  const target = thinSet.houseCost * 2 + 250000;
  const spare = state.board.filter(
    (t) => t.ownerPlayerId === bot.id && !t.isMortgaged && t.houses === 0 &&
      !(t.type === "property" && ownsFullColorGroup(state.board, bot.id, t.colorGroup)),
  ).sort((a, b) => a.price - b.price);
  for (const t of spare) {
    if (bot.cash >= target) break;
    toggleMortgageTile(state, bot, t.index);
  }
}

function executeSingleBotTurn(state: StoredRoomState, bot: StoredGamePlayer, creditLimit: number): void {
  if (mustPayJailRelease(bot)) {
    const shortfall = JAIL_RELEASE_FEE - bot.cash;
    if (shortfall > 0 && bot.debt + shortfall <= creditLimit) takeLoan(state, bot, shortfall, creditLimit);
    if (!payJailRelease(state, bot).ok) {
      declarePlayerBankruptcy(state, bot);
      return;
    }
  }
  rollDiceForPlayer(state, bot);
  if (state.winnerGamePlayerId !== null) return;

  if (state.turnPhase === "action") {
    const tile = state.board[bot.position];
    if (tile?.type === "casino") {
      if (isStrongBot(bot) && bot.cash > 0) {
        // The casino has no edge to exploit: a strong bot keeps the stake symbolic.
        placeCasinoBet(state, bot, "red", Math.min(1000, bot.cash));
      } else if (bot.cash > 0) {
        const colors: CasinoColor[] = ["red", "black", "green"];
        placeCasinoBet(state, bot, colors[Math.floor(Math.random() * colors.length)], Math.min(100000, bot.cash));
      } else {
        state.turnPhase = "end_turn";
      }
    } else if (getPendingLandingCharge(state, bot)) {
      const charge = getPendingLandingCharge(state, bot)!;
      let shortfall = Math.max(0, charge.amount - bot.cash);
      const availableCredit = Math.max(0, creditLimit - bot.debt);
      if (shortfall > 0 && availableCredit > 0) {
        const borrowed = Math.min(shortfall, availableCredit);
        takeLoan(state, bot, borrowed, creditLimit);
        shortfall = Math.max(0, charge.amount - bot.cash);
      }
      if (shortfall > 0) {
        const mortgageable = state.board.filter(
          (candidate) => candidate.ownerPlayerId === bot.id && !candidate.isMortgaged && candidate.houses === 0,
        );
        for (const asset of mortgageable) {
          if (bot.cash >= charge.amount) break;
          toggleMortgageTile(state, bot, asset.index);
        }
      }
      if (bot.cash >= charge.amount) {
        payLandingCharge(state, bot);
      } else {
        declarePlayerBankruptcy(state, bot);
      }
    } else if (tile && tile.ownerPlayerId === null && tile.price > 0 && isStrongBot(bot)) {
      // Strong bots buy almost everything early and borrow for tiles that matter to a set.
      const reserve = 60000;
      const wanted = strongBotTileValue(state, bot, tile) > tile.price * 1.05;
      if (bot.cash < tile.price + reserve && wanted) {
        const need = tile.price + reserve - bot.cash;
        if (bot.debt + need <= creditLimit) takeLoan(state, bot, need, creditLimit);
      }
      if (bot.cash >= tile.price + (wanted ? 0 : reserve)) buyCurrentTile(state, bot);
      else state.turnPhase = "end_turn";
    } else if (tile && tile.ownerPlayerId === null && tile.price > 0) {
      if (bot.cash >= tile.price + 150000) {
        buyCurrentTile(state, bot);
      } else if (bot.cash < tile.price && bot.debt + 300000 <= creditLimit && tile.price >= 180000) {
        takeLoan(state, bot, 300000, creditLimit);
        if (bot.cash >= tile.price) {
          buyCurrentTile(state, bot);
        } else {
          state.turnPhase = "end_turn";
        }
      } else {
        state.turnPhase = "end_turn";
      }
    }
  }

  if (isStrongBot(bot)) {
    strongBotSeekSet(state, bot);
    strongBotFundBuilding(state, bot);
    // Build up every complete set evenly, keeping a cushion for rent.
    for (let built = 0; built < 6; built++) {
      const options = state.board.filter(
        (t) =>
          t.type === "property" &&
          t.ownerPlayerId === bot.id &&
          !t.isMortgaged &&
          t.houses < 5 &&
          ownsFullColorGroup(state.board, bot.id, t.colorGroup) &&
          canBuildOnLowestGroupLevel(state.board, t) &&
          bot.cash >= t.houseCost + 250000,
      );
      if (!options.length) break;
      options.sort((a, b) => a.houses - b.houses || b.baseRent - a.baseRent);
      if (!buildHouseOnTile(state, bot, options[0].index).ok) break;
    }
    if (bot.debt > 0 && bot.cash > 1200000) repayLoan(state, bot, Math.min(bot.debt, bot.cash - 900000));
    return;
  }

  if (bot.cash > 600000) {
    const buildable = state.board.find(
      (t) =>
        t.type === "property" &&
        t.ownerPlayerId === bot.id &&
        !t.isMortgaged &&
        t.houses < 5 &&
        ownsFullColorGroup(state.board, bot.id, t.colorGroup) &&
        canBuildOnLowestGroupLevel(state.board, t) &&
        bot.cash >= t.houseCost + 300000,
    );
    if (buildable) {
      buildHouseOnTile(state, bot, buildable.index);
    }
  }

  if (bot.debt > 0 && bot.cash > 900000) {
    repayLoan(state, bot, Math.min(bot.debt, 200000));
  }
}

/**
 * Passes the turn to the next player who can move. Bots are not played here:
 * a bot's turn is left pending (phase "roll") and the server plays it with
 * runPendingBotTurn() after BOT_TURN_DELAY_MS, so each move is saved and shown
 * on its own instead of every bot moving at once.
 */
export function advanceTurn(state: StoredRoomState): void {
  if (state.turnPhase === "finished") return;

  const activePlayers = state.players.filter((p) => !p.isBankrupt);
  if (activePlayers.length <= 1) {
    state.turnPhase = "finished";
    state.winnerGamePlayerId = activePlayers[0]?.id ?? null;
    return;
  }

  let safety = 0;
  while (safety < state.players.length + 1) {
    safety++;
    const currentIdx = state.players.findIndex((p) => p.id === state.currentTurnGamePlayerId);
    let nextIdx = (currentIdx + 1) % state.players.length;
    while (state.players[nextIdx].isBankrupt) {
      nextIdx = (nextIdx + 1) % state.players.length;
    }

    // Back at the first seat: a new round starts. A mode with a round limit ends here.
    if (nextIdx <= currentIdx && state.roundNumber !== undefined) {
      state.roundNumber += 1;
      const limit = state.rules?.roundLimit;
      if (limit && state.roundNumber > limit) {
        finishOnRoundLimit(state, limit);
        return;
      }
    }

    const nextPlayer = state.players[nextIdx];
    state.currentTurnGamePlayerId = nextPlayer.id;
    state.turnNumber += 1;
    state.rollsThisTurn = 0;
    state.turnStartedAt = new Date().toISOString();

    if (nextPlayer.skipNextTurn) {
      nextPlayer.skipNextTurn = false;
      addLog(state, "event", `${nextPlayer.username} пропускає хід через клітинку «Пропуск».`);
      continue;
    }

    if (nextPlayer.moveBackwardNextTurn) {
      nextPlayer.moveBackwardNextTurn = false;
      nextPlayer.moveBackwardOnNextMove = true;
    }

    state.turnPhase = "roll";
    break;
  }
  state.turnStartedAt = new Date().toISOString();
}

/** The last round is over: the player with the largest net worth wins. */
export function finishOnRoundLimit(state: StoredRoomState, limit: number): void {
  const alive = state.players.filter((p) => !p.isBankrupt);
  if (alive.length === 0) return;
  const best = alive.reduce((a, b) => (calculateNetWorth(state, b) > calculateNetWorth(state, a) ? b : a));
  state.roundNumber = limit;
  state.winnerGamePlayerId = best.id;
  state.turnPhase = "finished";
  state.activeAuction = null;
  delete state.pendingEventCardChoice;
  addLog(state, "system", `Минуло ${limit} кіл — партію завершено. Перемагає ${best.username} з найбільшим капіталом.`);
}

/** Time a bot waits before moving: long enough for the previous token's walk to finish on screen. */
export const BOT_TURN_DELAY_MS = 3200;

export function isBotTurnPending(state: StoredRoomState): boolean {
  if (state.turnPhase !== "roll" || state.winnerGamePlayerId !== null) return false;
  const current = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  return !!current && current.isBot && !current.isBankrupt;
}

/** Epoch ms at which the pending bot turn is due, or null when no bot is waiting. */
export function botTurnDueAt(state: StoredRoomState): number | null {
  if (!isBotTurnPending(state)) return null;
  const started = Date.parse(state.turnStartedAt ?? "");
  return (Number.isFinite(started) ? started : 0) + BOT_TURN_DELAY_MS;
}

/** Shortest turn timer the server enforces, whatever a room was created with. */
export const MIN_TURN_TIMER_SEC = 10;

/**
 * Epoch ms by which the current human player must finish their turn, or null
 * when no deadline applies (bots, auctions, a finished or waiting game).
 * The clock starts again at every new turn (turnStartedAt).
 */
export function turnDeadlineAt(state: StoredRoomState, turnTimerSec: number): number | null {
  if (!["roll", "action", "event_card_choice"].includes(state.turnPhase)) return null;
  if (state.winnerGamePlayerId !== null) return null;
  const current = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!current || current.isBot || current.isBankrupt) return null;
  const started = Date.parse(state.turnStartedAt ?? "");
  if (!Number.isFinite(started)) return null;
  const seconds = Math.max(MIN_TURN_TIMER_SEC, Math.floor(turnTimerSec) || 0);
  return started + seconds * 1000;
}

/**
 * The current player let the turn timer run out: they are out of the match.
 * Like a bankruptcy, their cash and assets go back to the bank; the turn moves on.
 */
export function eliminateForTimeout(state: StoredRoomState): void {
  const gp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!gp || gp.isBankrupt) return;
  addLog(state, "system", `${gp.username} не зробив хід вчасно: час вийшов, гравець вибуває з матчу.`);
  delete state.pendingEventCardChoice;
  declarePlayerBankruptcy(state, gp);
  if ((state.turnPhase as string) !== "finished") advanceTurn(state);
}

/**
 * Takes a player out of a running match (removed by an admin, or their profile
 * was deleted). Their assets go back to the bank, their open trades and bids are
 * cancelled, and the turn moves on if it was theirs. Returns false if there was
 * nothing to do.
 */
export function removePlayerFromMatch(state: StoredRoomState, gamePlayerId: number, reason: string): boolean {
  const gp = state.players.find((p) => p.id === gamePlayerId);
  if (!gp || gp.isBankrupt || state.turnPhase === "finished") return false;
  const wasCurrent = state.currentTurnGamePlayerId === gp.id;
  const phaseBefore = state.turnPhase;

  addLog(state, "system", `${gp.username}: ${reason}`);
  for (const trade of state.pendingTrades) {
    if (trade.status === "pending" && (trade.fromGamePlayerId === gp.id || trade.toGamePlayerId === gp.id)) {
      trade.status = "declined";
    }
  }
  if (state.activeAuction?.highestBidderId === gp.id) {
    state.activeAuction.highestBidderId = null;
    state.activeAuction.highestBidderName = null;
  }

  declarePlayerBankruptcy(state, gp);
  if ((state.turnPhase as string) === "finished") return true;
  if (wasCurrent) {
    delete state.pendingEventCardChoice;
    if (phaseBefore === "auction") state.activeAuction = null;
    advanceTurn(state);
  } else {
    // Someone else's turn goes on exactly where it was.
    state.turnPhase = phaseBefore;
  }
  return true;
}

/** Plays the waiting bot's whole turn, then passes the turn on. */
export function runPendingBotTurn(state: StoredRoomState, creditLimit: number): void {
  if (!isBotTurnPending(state)) return;
  const bot = state.players.find((p) => p.id === state.currentTurnGamePlayerId)!;
  executeSingleBotTurn(state, bot, creditLimit);
  if (state.winnerGamePlayerId !== null || (state.turnPhase as string) === "finished") return;
  advanceTurn(state);
}
