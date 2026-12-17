// src/lib/monopoly-engine.test.ts
import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

// src/lib/monopoly-engine.ts
var BOARD_SIZE = 42;
var CASINO_MAX_BET = 5e5;
var JAIL_VISIT_FEE = 5e4;
var JAIL_RELEASE_FEE = 2e5;
var JAIL_FREE_TRIES = 3;
function mustPayJailRelease(gp) {
  return gp.inJail && gp.jailTurns >= JAIL_FREE_TRIES;
}
function payJailRelease(state, gp) {
  if (state.currentTurnGamePlayerId !== gp.id || state.turnPhase !== "roll") {
    return { ok: false, error: "\u0412\u0438\u0439\u0442\u0438 \u0437 \u0432'\u044F\u0437\u043D\u0438\u0446\u0456 \u043C\u043E\u0436\u043D\u0430 \u043D\u0430 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0441\u0432\u043E\u0433\u043E \u0445\u043E\u0434\u0443" };
  }
  if (!gp.inJail) return { ok: false, error: "\u0412\u0438 \u043D\u0435 \u0443 \u0432'\u044F\u0437\u043D\u0438\u0446\u0456" };
  if (!spendCash(gp, JAIL_RELEASE_FEE)) {
    return { ok: false, error: `\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E ${fmtUsd(JAIL_RELEASE_FEE)}. \u0412\u0456\u0437\u044C\u043C\u0456\u0442\u044C \u043A\u0440\u0435\u0434\u0438\u0442 \u0430\u0431\u043E \u0437\u0430\u043A\u043B\u0430\u0434\u0456\u0442\u044C \u0430\u043A\u0442\u0438\u0432\u0438.` };
  }
  gp.inJail = false;
  gp.jailTurns = 0;
  addLog(state, "event", `${gp.username} \u0441\u043F\u043B\u0430\u0447\u0443\u0454 ${fmtUsd(JAIL_RELEASE_FEE)} \u0456 \u0432\u0438\u0445\u043E\u0434\u0438\u0442\u044C \u0437 \u0432'\u044F\u0437\u043D\u0438\u0446\u0456.`);
  return { ok: true };
}
var JACKPOT_RENT_SHARE = 0.1;
var TILE_LABELS_UK = {
  tile_go: "\u0421\u0442\u0430\u0440\u0442",
  tile_pizzeria: "\u041F\u0456\u0446\u0435\u0440\u0456\u044F",
  tile_tax_1: "\u041F\u043E\u0434\u0430\u0442\u043E\u043A",
  tile_burgers: "\u0411\u0443\u0440\u0433\u0435\u0440\u043D\u0430",
  tile_pancakes: "\u041C\u043B\u0438\u043D\u0446\u0435\u0432\u0430",
  tile_skip: "\u041F\u0440\u043E\u043F\u0443\u0441\u043A",
  tile_guild_1: "\u041B\u0438\u0432\u0430\u0440\u043D\u0430 \u0433\u0456\u043B\u044C\u0434\u0456\u044F",
  tile_atelier: "\u0410\u0442\u0435\u043B\u044C\u0454",
  tile_hatshop: "\u041A\u0430\u043F\u0435\u043B\u044E\u0448\u043D\u0430",
  tile_event_1: "\u041F\u043E\u0434\u0456\u044F",
  tile_shoes: "\u0412\u0437\u0443\u0442\u0442\u0454\u0432\u0438\u0439 \u0446\u0435\u0445",
  tile_bakery: "\u041A\u043E\u043D\u0434\u0438\u0442\u0435\u0440\u0441\u044C\u043A\u0430",
  tile_icecream: "\u041A\u0430\u0444\u0435-\u043C\u043E\u0440\u043E\u0437\u0438\u0432\u043E",
  tile_jail: "\u0412'\u044F\u0437\u043D\u0438\u0446\u044F",
  tile_bookstore: "\u041A\u043D\u0438\u0433\u0430\u0440\u043D\u044F",
  tile_flowers: "\u041A\u0432\u0456\u0442\u043A\u043E\u0432\u0438\u0439 \u0441\u0430\u043B\u043E\u043D",
  tile_petshop: "\u0417\u043E\u043E\u043C\u0430\u0433\u0430\u0437\u0438\u043D",
  tile_guild_2: "\u0425\u043B\u0456\u0431\u043D\u0430 \u0433\u0456\u043B\u044C\u0434\u0456\u044F",
  tile_post: "\u041F\u043E\u0448\u0442\u043E\u0432\u0430 \u0441\u043B\u0443\u0436\u0431\u0430",
  tile_event_2: "\u041F\u043E\u0434\u0456\u044F",
  tile_courier: "\u041A\u0443\u0440'\u0454\u0440\u0441\u044C\u043A\u0430 \u0441\u043B\u0443\u0436\u0431\u0430",
  tile_casino: "\u041A\u0430\u0437\u0438\u043D\u043E",
  tile_cinema: "\u041A\u0456\u043D\u043E\u0442\u0435\u0430\u0442\u0440",
  tile_tax_2: "\u041F\u043E\u0434\u0430\u0442\u043E\u043A",
  tile_bowling: "\u0411\u043E\u0443\u043B\u0456\u043D\u0433-\u043A\u043B\u0443\u0431",
  tile_esports: "\u041A\u0456\u0431\u0435\u0440\u0430\u0440\u0435\u043D\u0430",
  tile_back: "\u041D\u0430\u0437\u0430\u0434",
  tile_guild_3: "\u0410\u0433\u0440\u043E \u0433\u0456\u043B\u044C\u0434\u0456\u044F",
  tile_concrete: "\u0411\u0435\u0442\u043E\u043D\u043D\u0438\u0439 \u0437\u0430\u0432\u043E\u0434",
  tile_foundry: "\u041B\u0438\u0432\u0430\u0440\u043D\u0438\u0439 \u0446\u0435\u0445",
  tile_event_3: "\u041F\u043E\u0434\u0456\u044F",
  tile_rolling_mill: "\u041F\u0440\u043E\u043A\u0430\u0442\u043D\u0438\u0439 \u0441\u0442\u0430\u043D",
  tile_hotel: "\u0413\u0440\u0430\u043D\u0434-\u0433\u043E\u0442\u0435\u043B\u044C",
  tile_restaurant: "\u0420\u0435\u0441\u0442\u043E\u0440\u0430\u043D-\u043B\u044E\u043A\u0441",
  tile_vacation: "\u0412\u0456\u0434\u043F\u0443\u0441\u0442\u043A\u0430",
  tile_robotics: "\u0420\u043E\u0431\u043E\u0442\u043E\u0442\u0435\u0445\u043D\u0456\u043A\u0430",
  tile_microchips: "\u041C\u0456\u043A\u0440\u043E\u0447\u0456\u043F\u0438",
  tile_quantum: "\u041A\u0432\u0430\u043D\u0442\u043E\u0432\u0430 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0456\u044F",
  tile_guild_4: "\u041C\u043E\u0440\u0441\u044C\u043A\u0430 \u0433\u0456\u043B\u044C\u0434\u0456\u044F",
  tile_auction_house: "\u0410\u0443\u043A\u0446\u0456\u043E\u043D\u043D\u0438\u0439 \u0434\u0456\u043C",
  tile_tax_3: "\u041F\u043E\u0434\u0430\u0442\u043E\u043A",
  tile_antiques: "\u0410\u043D\u0442\u0438\u043A\u0432\u0430\u0440\u0456\u0430\u0442",
  tile_property_gamble: "\u0416\u0435\u0440\u0435\u0431 \u043D\u0435\u0440\u0443\u0445\u043E\u043C\u043E\u0441\u0442\u0456",
  tile_jackpot: "\u0414\u0436\u0435\u043A\u043F\u043E\u0442"
};
function tileLabel(tile) {
  return tile ? TILE_LABELS_UK[tile.key] ?? tile.key : "\u043D\u0435\u0432\u0456\u0434\u043E\u043C\u0430 \u043A\u043B\u0456\u0442\u0438\u043D\u043A\u0430";
}
function createInitialBoard() {
  const defs = [
    // TOP ROW (0..13)
    { index: 0, key: "tile_go", type: "go", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 1, key: "tile_pizzeria", type: "property", colorGroup: "fastfood", price: 1e5, baseRent: 6e3, houseCost: 9e4 },
    { index: 2, key: "tile_tax_1", type: "tax", colorGroup: "special", price: 1e5, baseRent: 1e5, houseCost: 0 },
    { index: 3, key: "tile_burgers", type: "property", colorGroup: "fastfood", price: 1e5, baseRent: 6e3, houseCost: 9e4 },
    { index: 4, key: "tile_pancakes", type: "property", colorGroup: "fastfood", price: 1e5, baseRent: 6e3, houseCost: 9e4 },
    { index: 5, key: "tile_skip", type: "skip", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 6, key: "tile_guild_1", type: "railroad", colorGroup: "guild", price: 25e4, baseRent: 25e3, houseCost: 0 },
    { index: 7, key: "tile_atelier", type: "property", colorGroup: "fashion", price: 13e4, baseRent: 8e3, houseCost: 117e3 },
    { index: 8, key: "tile_hatshop", type: "property", colorGroup: "fashion", price: 13e4, baseRent: 8e3, houseCost: 117e3 },
    { index: 9, key: "tile_event_1", type: "event", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 10, key: "tile_shoes", type: "property", colorGroup: "fashion", price: 13e4, baseRent: 8e3, houseCost: 117e3 },
    { index: 11, key: "tile_bakery", type: "property", colorGroup: "sweets", price: 15e4, baseRent: 9e3, houseCost: 135e3 },
    { index: 12, key: "tile_icecream", type: "property", colorGroup: "sweets", price: 15e4, baseRent: 9e3, houseCost: 135e3 },
    { index: 13, key: "tile_jail", type: "jail", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    // RIGHT COLUMN (14..20)
    { index: 14, key: "tile_bookstore", type: "property", colorGroup: "retail", price: 18e4, baseRent: 11e3, houseCost: 162e3 },
    { index: 15, key: "tile_flowers", type: "property", colorGroup: "retail", price: 18e4, baseRent: 11e3, houseCost: 162e3 },
    { index: 16, key: "tile_petshop", type: "property", colorGroup: "retail", price: 18e4, baseRent: 11e3, houseCost: 162e3 },
    { index: 17, key: "tile_guild_2", type: "railroad", colorGroup: "guild", price: 25e4, baseRent: 25e3, houseCost: 0 },
    { index: 18, key: "tile_post", type: "property", colorGroup: "logistics", price: 26e4, baseRent: 16e3, houseCost: 234e3 },
    { index: 19, key: "tile_event_2", type: "event", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 20, key: "tile_courier", type: "property", colorGroup: "logistics", price: 26e4, baseRent: 16e3, houseCost: 234e3 },
    // BOTTOM-RIGHT CORNER (21) & BOTTOM ROW (22..33)
    { index: 21, key: "tile_casino", type: "casino", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 22, key: "tile_cinema", type: "property", colorGroup: "entertainment", price: 32e4, baseRent: 19e3, houseCost: 288e3 },
    { index: 23, key: "tile_tax_2", type: "tax", colorGroup: "special", price: 15e4, baseRent: 15e4, houseCost: 0 },
    { index: 24, key: "tile_bowling", type: "property", colorGroup: "entertainment", price: 32e4, baseRent: 19e3, houseCost: 288e3 },
    { index: 25, key: "tile_esports", type: "property", colorGroup: "entertainment", price: 32e4, baseRent: 19e3, houseCost: 288e3 },
    { index: 26, key: "tile_back", type: "back", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 27, key: "tile_guild_3", type: "railroad", colorGroup: "guild", price: 25e4, baseRent: 25e3, houseCost: 0 },
    { index: 28, key: "tile_concrete", type: "property", colorGroup: "industry", price: 35e4, baseRent: 21e3, houseCost: 315e3 },
    { index: 29, key: "tile_foundry", type: "property", colorGroup: "industry", price: 35e4, baseRent: 21e3, houseCost: 315e3 },
    { index: 30, key: "tile_event_3", type: "event", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 31, key: "tile_rolling_mill", type: "property", colorGroup: "industry", price: 35e4, baseRent: 21e3, houseCost: 315e3 },
    { index: 32, key: "tile_hotel", type: "property", colorGroup: "hospitality", price: 4e5, baseRent: 24e3, houseCost: 36e4 },
    { index: 33, key: "tile_restaurant", type: "property", colorGroup: "hospitality", price: 4e5, baseRent: 24e3, houseCost: 36e4 },
    // BOTTOM-LEFT CORNER (34) & LEFT COLUMN (35..41)
    { index: 34, key: "tile_vacation", type: "free_parking", colorGroup: "special", price: 0, baseRent: 0, houseCost: 0 },
    { index: 35, key: "tile_robotics", type: "property", colorGroup: "tech", price: 45e4, baseRent: 27e3, houseCost: 405e3 },
    { index: 36, key: "tile_microchips", type: "property", colorGroup: "tech", price: 45e4, baseRent: 27e3, houseCost: 405e3 },
    { index: 37, key: "tile_quantum", type: "property", colorGroup: "tech", price: 45e4, baseRent: 27e3, houseCost: 405e3 },
    { index: 38, key: "tile_guild_4", type: "railroad", colorGroup: "guild", price: 25e4, baseRent: 25e3, houseCost: 0 },
    { index: 39, key: "tile_auction_house", type: "property", colorGroup: "luxury", price: 55e4, baseRent: 33e3, houseCost: 495e3 },
    { index: 40, key: "tile_tax_3", type: "tax", colorGroup: "special", price: 2e5, baseRent: 2e5, houseCost: 0 },
    { index: 41, key: "tile_antiques", type: "property", colorGroup: "luxury", price: 55e4, baseRent: 33e3, houseCost: 495e3 }
  ];
  return defs.map((d) => ({
    ...d,
    ownerPlayerId: null,
    houses: 0,
    isMortgaged: false
  }));
}
function fmtUsd(n) {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")}$`;
}
function startBonus(state) {
  return state.rules?.startBonus ?? 2e5;
}
var TEMPLE_EFFECT_PERCENT = 15;
function templeMultiplier(gp, now = Date.now()) {
  const effect = gp.templeEffect;
  if (!effect || gp.isBot || !(Date.parse(effect.until) > now)) return 1;
  return effect.kind === "blessing" ? 1 + TEMPLE_EFFECT_PERCENT / 100 : 1 - TEMPLE_EFFECT_PERCENT / 100;
}
function templePayout(gp, amount) {
  const m = templeMultiplier(gp);
  if (m === 1 || amount <= 0) return { amount, note: "" };
  const adjusted = Math.round(amount * m);
  return {
    amount: adjusted,
    note: m > 1 ? ` (\u0431\u043B\u0430\u0433\u043E\u0441\u043B\u043E\u0432\u0435\u043D\u043D\u044F \u0445\u0440\u0430\u043C\u0443 +${TEMPLE_EFFECT_PERCENT}%)` : ` (\u043F\u0440\u043E\u043A\u043B\u044F\u0442\u0442\u044F \u0445\u0440\u0430\u043C\u0443 \u2212${TEMPLE_EFFECT_PERCENT}%)`
  };
}
function applyPropertyGamble(state, gp) {
  const assetTypes = /* @__PURE__ */ new Set(["property", "railroad", "utility"]);
  const assets = state.board.filter((tile2) => assetTypes.has(tile2.type));
  const ownAssets = assets.filter((tile2) => tile2.ownerPlayerId === gp.id);
  const unownedAssets = assets.filter((tile2) => tile2.ownerPlayerId === null);
  const eligibleOpponentIds = new Set(
    state.players.filter((player2) => player2.id !== gp.id && !player2.isBankrupt).map((player2) => player2.id)
  );
  const opponentAssets = assets.filter((tile2) => tile2.ownerPlayerId !== null && eligibleOpponentIds.has(tile2.ownerPlayerId));
  const possibleOutcomes = [];
  if (ownAssets.length > 0) possibleOutcomes.push("lose");
  if (unownedAssets.length > 0) possibleOutcomes.push("gift");
  if (opponentAssets.length > 0) possibleOutcomes.push("steal");
  if (possibleOutcomes.length === 0) {
    addLog(state, "event", `${gp.username} \u0442\u044F\u0433\u043D\u0435 \xAB\u0416\u0440\u0435\u0431\u0456\u0439 \u043D\u0435\u0440\u0443\u0445\u043E\u043C\u043E\u0441\u0442\u0456\xBB, \u0430\u043B\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0445 \u043A\u043B\u0456\u0442\u0438\u043D\u043E\u043A \u0443\u0436\u0435 \u043D\u0435\u043C\u0430\u0454.`);
    return;
  }
  const outcome = possibleOutcomes[Math.floor(Math.random() * possibleOutcomes.length)];
  if (outcome === "lose") {
    const tile2 = ownAssets[Math.floor(Math.random() * ownAssets.length)];
    tile2.ownerPlayerId = null;
    tile2.houses = 0;
    tile2.isMortgaged = false;
    addLog(state, "event", `${gp.username} \u0437\u0430 \u0436\u0435\u0440\u0435\u0431\u043E\u043C \u0432\u0442\u0440\u0430\u0447\u0430\u0454 \xAB${tileLabel(tile2)}\xBB. \u041A\u043B\u0456\u0442\u0438\u043D\u043A\u0430 \u043F\u043E\u0432\u0435\u0440\u0442\u0430\u0454\u0442\u044C\u0441\u044F \u0431\u0430\u043D\u043A\u0443.`);
    return;
  }
  if (outcome === "gift") {
    const tile2 = unownedAssets[Math.floor(Math.random() * unownedAssets.length)];
    tile2.ownerPlayerId = gp.id;
    addLog(state, "event", `${gp.username} \u043E\u0442\u0440\u0438\u043C\u0443\u0454 \u0432\u0456\u0434 \u0431\u0430\u043D\u043A\u0443 \u0432 \u043F\u043E\u0434\u0430\u0440\u0443\u043D\u043E\u043A \xAB${tileLabel(tile2)}\xBB!`);
    return;
  }
  const tile = opponentAssets[Math.floor(Math.random() * opponentAssets.length)];
  const previousOwner = state.players.find((player2) => player2.id === tile.ownerPlayerId);
  tile.ownerPlayerId = gp.id;
  addLog(
    state,
    "event",
    `${gp.username} \u0437\u0430 \u0436\u0435\u0440\u0435\u0431\u043E\u043C \u0437\u0430\u0431\u0438\u0440\u0430\u0454 \xAB${tileLabel(tile)}\xBB \u0443 ${previousOwner?.username ?? "\u0441\u0443\u043F\u0435\u0440\u043D\u0438\u043A\u0430"}!`
  );
}
function addLog(state, type, text, eventCard) {
  state.recentEvents.unshift({
    id: state.nextLogId++,
    type,
    text,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    ...eventCard ? { eventCard } : {}
  });
  if (state.recentEvents.length > 50) {
    state.recentEvents = state.recentEvents.slice(0, 50);
  }
}
function canBuildOnLowestGroupLevel(board, tile) {
  const group = board.filter(
    (candidate) => candidate.type === "property" && candidate.colorGroup === tile.colorGroup && candidate.ownerPlayerId === tile.ownerPlayerId
  );
  return group.length > 0 && tile.houses === Math.min(...group.map((candidate) => candidate.houses));
}
function ownsFullColorGroup(board, gamePlayerId, colorGroup) {
  if (["special", "guild", "railroad", "utility"].includes(colorGroup)) return false;
  const groupTiles = board.filter((t) => t.colorGroup === colorGroup);
  return groupTiles.length > 0 && groupTiles.every((t) => t.ownerPlayerId === gamePlayerId && !t.isMortgaged);
}
function calculateRent(board, tile, _diceSum) {
  if (tile.ownerPlayerId === null || tile.isMortgaged) return 0;
  if (tile.type === "railroad") {
    const ownedCount = board.filter(
      (t) => t.type === "railroad" && t.ownerPlayerId === tile.ownerPlayerId && !t.isMortgaged
    ).length;
    return 25e3 * Math.pow(2, Math.max(0, ownedCount - 1));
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
function spendCash(gp, amount) {
  if (!Number.isSafeInteger(amount) || amount < 0 || gp.cash < amount) return false;
  gp.cash -= amount;
  return true;
}
function spendAvailableCash(gp, amount) {
  const paid = Math.min(Math.max(0, gp.cash), Math.max(0, amount));
  gp.cash = Math.max(0, gp.cash - paid);
  return paid;
}
function getPendingLandingCharge(state, gp) {
  if (!gp || state.turnPhase !== "action") return null;
  const tile = state.board[gp.position];
  if (!tile) return null;
  if (tile.type === "tax") {
    return { type: "tax", amount: tile.price, recipientUsername: null };
  }
  if (["property", "railroad", "utility"].includes(tile.type) && tile.ownerPlayerId != null && tile.ownerPlayerId !== gp.id && !tile.isMortgaged) {
    const owner = state.players.find((player2) => player2.id === tile.ownerPlayerId);
    if (!owner || owner.isBankrupt) return null;
    const amount = calculateRent(state.board, tile, state.lastDice.reduce((sum, value) => sum + value, 0));
    return amount > 0 ? { type: "rent", amount, recipientUsername: owner.username } : null;
  }
  return null;
}
function canDeclareBankruptcyForCharge(state, gp, chargeAmount, creditLimit) {
  const availableCredit = Math.max(0, creditLimit - gp.debt);
  const mortgageValue = state.board.filter((tile) => tile.ownerPlayerId === gp.id && !tile.isMortgaged && tile.houses === 0).reduce((sum, tile) => sum + Math.floor(tile.price * 0.5), 0);
  return gp.cash < chargeAmount && gp.cash + availableCredit + mortgageValue < chargeAmount;
}
function declarePlayerBankruptcy(state, gp) {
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
  addLog(state, "system", `${gp.username} \u043E\u0433\u043E\u043B\u043E\u0441\u0438\u0432 \u0431\u0430\u043D\u043A\u0440\u0443\u0442\u0441\u0442\u0432\u043E. \u0423\u0441\u0456 \u0430\u043A\u0442\u0438\u0432\u0438 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u043E \u0431\u0430\u043D\u043A\u0443.`);
  const alive = state.players.filter((player2) => !player2.isBankrupt);
  if (alive.length === 1) {
    state.winnerGamePlayerId = alive[0].id;
    state.turnPhase = "finished";
    addLog(state, "system", `${alive[0].username} \u043F\u0435\u0440\u0435\u043C\u0430\u0433\u0430\u0454 \u0443 \u043F\u0430\u0440\u0442\u0456\u0457!`);
  } else {
    state.turnPhase = "end_turn";
  }
}
function payLandingCharge(state, gp) {
  const charge = getPendingLandingCharge(state, gp);
  if (!charge) return { ok: false, error: "No rent or tax payment is pending" };
  if (!spendCash(gp, charge.amount)) {
    return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u043A\u043E\u0448\u0442\u0456\u0432. \u0421\u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0441\u043A\u043E\u0440\u0438\u0441\u0442\u0430\u0439\u0442\u0435\u0441\u044F \u043A\u0440\u0435\u0434\u0438\u0442\u043E\u043C \u0430\u0431\u043E \u0437\u0430\u0441\u0442\u0430\u0432\u043E\u044E \u0430\u043A\u0442\u0438\u0432\u0456\u0432." };
  }
  let jackpotContribution = 0;
  if (charge.type === "rent") {
    const tile = state.board[gp.position];
    const owner = tile && state.players.find((player2) => player2.id === tile.ownerPlayerId);
    if (state.board.some((boardTile) => boardTile.type === "jackpot")) {
      jackpotContribution = Math.floor(charge.amount * (state.rules?.jackpotShare ?? JACKPOT_RENT_SHARE));
      state.jackpotPool = Math.max(0, state.jackpotPool ?? 0) + jackpotContribution;
    }
    if (owner && !owner.isBankrupt) owner.cash += charge.amount - jackpotContribution;
  }
  addLog(
    state,
    "rent",
    charge.type === "tax" ? `${gp.username} \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0443\u0454 \u043E\u043F\u043B\u0430\u0442\u0443 \u041F\u043E\u0434\u0430\u0442\u043A\u0443 ${fmtUsd(charge.amount)}.` : jackpotContribution > 0 ? `${gp.username} \u0441\u043F\u043B\u0430\u0447\u0443\u0454 \u043E\u0440\u0435\u043D\u0434\u0443 ${fmtUsd(charge.amount)}: ${fmtUsd(jackpotContribution)} \u0434\u043E \u0434\u0436\u0435\u043A\u043F\u043E\u0442\u0443, ${fmtUsd(charge.amount - jackpotContribution)} \u0433\u0440\u0430\u0432\u0446\u044E ${charge.recipientUsername}.` : `${gp.username} \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0443\u0454 \u043E\u0440\u0435\u043D\u0434\u0443 ${fmtUsd(charge.amount)} \u0433\u0440\u0430\u0432\u0446\u044E ${charge.recipientUsername}.`
  );
  const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
  state.turnPhase = isDouble && !gp.inJail ? "roll" : "end_turn";
  return { ok: true };
}
var EVENT_CARDS = [
  {
    key: "city_express",
    title: "\u041C\u0456\u0441\u044C\u043A\u0438\u0439 \u0435\u043A\u0441\u043F\u0440\u0435\u0441",
    description: "\u0422\u0435\u043B\u0435\u043F\u043E\u0440\u0442 \u043D\u0430 \xAB\u0421\u0442\u0430\u0440\u0442\xBB \u0456 \u0431\u043E\u043D\u0443\u0441 200 000$.",
    effect: "start"
  },
  {
    key: "lottery_ticket",
    title: "\u0429\u0430\u0441\u043B\u0438\u0432\u0438\u0439 \u043A\u0432\u0438\u0442\u043E\u043A",
    description: "50% \u0448\u0430\u043D\u0441 \u0432\u0438\u0433\u0440\u0430\u0442\u0438 300 000$; \u0456\u043D\u0430\u043A\u0448\u0435 \u0441\u043F\u043B\u0430\u0442\u0438 \u0448\u0442\u0440\u0430\u0444 100 000$.",
    effect: "lottery"
  },
  {
    key: "investor_dividend",
    title: "\u0414\u0438\u0432\u0456\u0434\u0435\u043D\u0434\u0438 \u0456\u043D\u0432\u0435\u0441\u0442\u043E\u0440\u0430",
    description: "\u041C\u0456\u0441\u044C\u043A\u0438\u0439 \u0444\u043E\u043D\u0434 \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u0443\u0454 \u043D\u0430 \u0440\u0430\u0445\u0443\u043D\u043E\u043A 150 000$.",
    effect: "cash",
    cashDelta: 15e4
  },
  {
    key: "branch_repair",
    title: "\u0422\u0435\u0440\u043C\u0456\u043D\u043E\u0432\u0438\u0439 \u0440\u0435\u043C\u043E\u043D\u0442",
    description: "\u041D\u0435\u0441\u043F\u043E\u0434\u0456\u0432\u0430\u043D\u0456 \u0432\u0438\u0442\u0440\u0430\u0442\u0438 \u043D\u0430 \u0444\u0456\u043B\u0456\u044E: \u0441\u043F\u043B\u0430\u0442\u0438 100 000$.",
    effect: "cash",
    cashDelta: -1e5
  },
  {
    key: "casino_route",
    title: "\u0422\u0430\u0454\u043C\u043D\u0438\u0439 \u043C\u0430\u0440\u0448\u0440\u0443\u0442",
    description: "\u0422\u0435\u043B\u0435\u043F\u043E\u0440\u0442 \u0434\u043E \u041A\u0430\u0437\u0438\u043D\u043E. \u041C\u043E\u0436\u043D\u0430 \u0437\u0440\u043E\u0431\u0438\u0442\u0438 \u0441\u0442\u0430\u0432\u043A\u0443 \u0434\u043E 500 000$.",
    effect: "casino"
  }
];
function shuffledEventCardKeys() {
  const keys = EVENT_CARDS.map((card) => card.key);
  for (let i = keys.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  return keys;
}
function applyEventCard(state, gp, card) {
  let description = card.description;
  if (card.effect === "start") {
    gp.position = 0;
    const start = templePayout(gp, startBonus(state));
    gp.cash += start.amount;
    if (start.note) description = `${description} \u0421\u0442\u0430\u0440\u0442: +${fmtUsd(start.amount)}${start.note}.`;
  } else if (card.effect === "lottery") {
    if (Math.random() < 0.5) {
      gp.cash += 3e5;
      description = "\u041B\u043E\u0442\u0435\u0440\u0435\u044F \u043F\u0440\u0438\u043D\u0435\u0441\u043B\u0430 \u0432\u0438\u0433\u0440\u0430\u0448 300 000$!";
    } else {
      const paid = spendAvailableCash(gp, 1e5);
      description = `\u041D\u0435 \u043F\u043E\u0449\u0430\u0441\u0442\u0438\u043B\u043E: \u0441\u043F\u043B\u0430\u0447\u0435\u043D\u043E \u0448\u0442\u0440\u0430\u0444 ${fmtUsd(paid)} \u0437 100 000$.`;
    }
  } else if (card.effect === "cash") {
    if (card.cashDelta < 0) {
      const paid = spendAvailableCash(gp, Math.abs(card.cashDelta));
      description = `${card.title}: \u0441\u043F\u043B\u0430\u0447\u0435\u043D\u043E ${fmtUsd(paid)} \u0437 ${fmtUsd(Math.abs(card.cashDelta))}.`;
    } else {
      gp.cash += card.cashDelta;
    }
  } else {
    gp.position = 21;
  }
  state.pendingEventCardChoice = void 0;
  addLog(
    state,
    "event",
    `${gp.username} \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0430\u0454 \u043A\u0430\u0440\u0442\u043A\u0443 \xAB${card.title}\xBB. ${description}`,
    { key: card.key, title: card.title, description, playerId: gp.id }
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
function chooseEventCardForPlayer(state, gp, slot) {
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
function calculateNetWorth(state, gp) {
  const assetValue = state.board.filter((t) => t.ownerPlayerId === gp.id).reduce((sum, t) => sum + (t.isMortgaged ? Math.floor(t.price * 0.5) : t.price) + t.houses * t.houseCost, 0);
  return gp.cash + assetValue - gp.debt;
}
function checkBankruptcy(state, gp) {
  if (gp.cash < 0) declarePlayerBankruptcy(state, gp);
}
function rollDiceForPlayer(state, gp) {
  const boardLen = state.board.length || BOARD_SIZE;
  const override = state.nextRollOverride?.gamePlayerId === gp.id ? state.nextRollOverride : void 0;
  if (override) delete state.nextRollOverride;
  const validPairs = override && Number.isInteger(override.total) && override.total >= 2 && override.total <= 12 ? Array.from({ length: 6 }, (_, index) => index + 1).map((first) => [first, override.total - first]).filter((pair) => pair[1] >= 1 && pair[1] <= 6) : [];
  const chosenPair = validPairs.length > 0 ? validPairs[Math.floor(Math.random() * validPairs.length)] : void 0;
  const d1 = chosenPair?.[0] ?? Math.floor(Math.random() * 6) + 1;
  const d2 = chosenPair?.[1] ?? Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2;
  const isDouble = d1 === d2;
  state.lastDice = [d1, d2];
  state.rollsThisTurn = (state.rollsThisTurn ?? 0) + 1;
  if (state.rollsThisTurn > 1) gp.lastBuildTurnNumber = void 0;
  if (gp.inJail) {
    if (isDouble) {
      gp.inJail = false;
      gp.jailTurns = 0;
      addLog(state, "roll", `${gp.username} \u0432\u0438\u043A\u0438\u0434\u0430\u0454 \u0434\u0443\u0431\u043B\u044C ${d1}:${d2} \u0456 \u0432\u0438\u0445\u043E\u0434\u0438\u0442\u044C \u0437 \u0432'\u044F\u0437\u043D\u0438\u0446\u0456 \u0431\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u043E!`);
    } else {
      gp.jailTurns += 1;
      const left = Math.max(0, JAIL_FREE_TRIES - gp.jailTurns);
      addLog(
        state,
        "roll",
        left > 0 ? `${gp.username} \u0432\u0438\u043A\u0438\u0434\u0430\u0454 ${d1}:${d2} \u0456 \u0437\u0430\u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u0443 \u0432'\u044F\u0437\u043D\u0438\u0446\u0456. \u0421\u043F\u0440\u043E\u0431 \u043D\u0430 \u0434\u0443\u0431\u043B\u044C: ${left}.` : `${gp.username} \u0432\u0438\u043A\u0438\u0434\u0430\u0454 ${d1}:${d2}. \u0421\u043F\u0440\u043E\u0431\u0438 \u0432\u0438\u0447\u0435\u0440\u043F\u0430\u043D\u043E: \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u043E\u0433\u043E \u0445\u043E\u0434\u0443 \u0442\u0440\u0435\u0431\u0430 \u0441\u043F\u043B\u0430\u0442\u0438\u0442\u0438 ${fmtUsd(JAIL_RELEASE_FEE)}.`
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
        `${gp.username} \u043F\u0440\u043E\u0439\u0448\u043E\u0432 \u0421\u0442\u0430\u0440\u0442 (+${fmtUsd(start.amount)}${start.note}) \u0456 \u0441\u043F\u043B\u0430\u0442\u0438\u0432 \u0432\u0456\u0434\u0441\u043E\u0442\u043A\u0438 \u0437\u0430 \u043A\u0440\u0435\u0434\u0438\u0442\u043E\u043C (-${fmtUsd(paidInterest)} \u0437 ${fmtUsd(interest)}).`
      );
    } else {
      addLog(state, "roll", `${gp.username} \u043F\u0440\u043E\u0439\u0448\u043E\u0432 \u0421\u0442\u0430\u0440\u0442 \u0456 \u043E\u0442\u0440\u0438\u043C\u0430\u0432 +${fmtUsd(start.amount)}${start.note}.`);
    }
  }
  let tile = state.board[newPos];
  addLog(
    state,
    "roll",
    `${gp.username} \u0432\u0438\u043A\u0438\u0434\u0430\u0454 ${d1} \u0456 ${d2} \u0442\u0430 \u0440\u0443\u0445\u0430\u0454\u0442\u044C\u0441\u044F ${moveBackward ? "\u043D\u0430\u0437\u0430\u0434" : "\u0432\u043F\u0435\u0440\u0435\u0434"} \u043D\u0430 ${sum} \u043A\u043B\u0456\u0442\u0438\u043D\u043E\u043A \u0434\u043E \xAB${tileLabel(tile)}\xBB.`
  );
  if (tile.type === "back") {
    gp.moveBackwardNextTurn = true;
    addLog(state, "event", `${gp.username} \u0437\u0443\u043F\u0438\u043D\u044F\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \xAB\u041D\u0430\u0437\u0430\u0434\xBB. \u041D\u0430\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u0445\u0456\u0434 \u0431\u0443\u0434\u0435 \u0443 \u0437\u0432\u043E\u0440\u043E\u0442\u043D\u043E\u043C\u0443 \u043D\u0430\u043F\u0440\u044F\u043C\u043A\u0443.`);
  }
  if (tile.type === "skip") {
    gp.skipNextTurn = true;
    addLog(state, "event", `${gp.username} \u0437\u0443\u043F\u0438\u043D\u044F\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \xAB\u041F\u0440\u043E\u043F\u0443\u0441\u043A\xBB \u0456 \u043F\u0440\u043E\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u0441\u0432\u0456\u0439 \u0445\u0456\u0434.`);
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
    addLog(state, "event", `${gp.username} \u043F\u043E\u0442\u0440\u0430\u043F\u043B\u044F\u0454 \u0434\u043E \u041A\u0430\u0437\u0438\u043D\u043E. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u043A\u043E\u043B\u0456\u0440 \u0456 \u0441\u0443\u043C\u0443 \u0441\u0442\u0430\u0432\u043A\u0438.`);
    state.turnPhase = "action";
    return;
  }
  if (tile.type === "jackpot") {
    const prize = Math.max(0, state.jackpotPool ?? 0);
    if (prize > 0) {
      const won = templePayout(gp, prize);
      gp.cash += won.amount;
      state.jackpotPool = Math.max(0, prize - won.amount);
      addLog(
        state,
        "event",
        state.jackpotPool > 0 ? `${gp.username} \u0437\u0430\u0431\u0438\u0440\u0430\u0454 \u0434\u0436\u0435\u043A\u043F\u043E\u0442 ${fmtUsd(won.amount)}${won.note}! \u0423 \u0444\u043E\u043D\u0434\u0456 \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F ${fmtUsd(state.jackpotPool)}.` : `${gp.username} \u0437\u0430\u0431\u0438\u0440\u0430\u0454 \u0434\u0436\u0435\u043A\u043F\u043E\u0442 ${fmtUsd(won.amount)}${won.note}! \u041F\u0440\u0438\u0437\u043E\u0432\u0438\u0439 \u0444\u043E\u043D\u0434 \u043E\u0431\u043D\u0443\u043B\u0435\u043D\u043E.`
      );
    } else {
      addLog(state, "event", `${gp.username} \u043F\u043E\u0442\u0440\u0430\u043F\u043B\u044F\u0454 \u043D\u0430 \u0414\u0436\u0435\u043A\u043F\u043E\u0442, \u0430\u043B\u0435 \u043F\u0440\u0438\u0437\u043E\u0432\u0438\u0439 \u0444\u043E\u043D\u0434 \u043F\u043E\u043A\u0438 \u043F\u043E\u0440\u043E\u0436\u043D\u0456\u0439.`);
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
      `${gp.username} \u0441\u043F\u043B\u0430\u0447\u0443\u0454 \u0448\u0442\u0440\u0430\u0444 \u0437\u0430 \u0437\u0443\u043F\u0438\u043D\u043A\u0443 \u0443 \u0412'\u044F\u0437\u043D\u0438\u0446\u0456: ${fmtUsd(paid)} \u0437 ${fmtUsd(JAIL_VISIT_FEE)}.`
    );
    checkBankruptcy(state, gp);
    if (state.turnPhase !== "finished") state.turnPhase = isDouble ? "roll" : "end_turn";
    return;
  }
  if (tile.type === "go_to_jail") {
    gp.position = 13;
    gp.inJail = true;
    gp.jailTurns = 0;
    addLog(state, "event", `${gp.username} \u0432\u0456\u0434\u043F\u0440\u0430\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u0434\u043E \u0412'\u044F\u0437\u043D\u0438\u0446\u0456!`);
    state.turnPhase = "end_turn";
    return;
  }
  if (tile.type === "tax") {
    addLog(state, "rent", `${gp.username} \u043C\u0430\u0454 \u0441\u043F\u043B\u0430\u0442\u0438\u0442\u0438 \u041F\u043E\u0434\u0430\u0442\u043E\u043A ${fmtUsd(tile.price)}. \u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0456\u0442\u044C \u043E\u043F\u043B\u0430\u0442\u0443.`);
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
      addLog(state, "event", `${gp.username} \u043E\u0431\u0438\u0440\u0430\u0454 \u043E\u0434\u043D\u0443 \u0437 \u043F'\u044F\u0442\u0438 \u0437\u0430\u043A\u0440\u0438\u0442\u0438\u0445 \u043A\u0430\u0440\u0442\u043E\u043A \u041F\u043E\u0434\u0456\u0457.`);
    }
    return;
  }
  if (tile.type === "property" || tile.type === "railroad" || tile.type === "utility") {
    if (tile.ownerPlayerId === null) {
      addLog(state, "system", `${gp.username} \u0434\u0443\u043C\u0430\u0454 \u043D\u0430\u0434 \u043A\u0443\u043F\u0456\u0432\u043B\u0435\u044E \xAB${tileLabel(tile)}\xBB.`);
      state.turnPhase = "action";
      return;
    }
    if (tile.ownerPlayerId !== gp.id && !tile.isMortgaged) {
      const owner = state.players.find((p) => p.id === tile.ownerPlayerId);
      const rent = calculateRent(state.board, tile, sum);
      if (owner && !owner.isBankrupt && rent > 0) {
        addLog(state, "rent", `${gp.username} \u043C\u0430\u0454 \u0441\u043F\u043B\u0430\u0442\u0438\u0442\u0438 \u043E\u0440\u0435\u043D\u0434\u0443 ${fmtUsd(rent)} \u0433\u0440\u0430\u0432\u0446\u044E ${owner.username}. \u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0456\u0442\u044C \u043E\u043F\u043B\u0430\u0442\u0443.`);
        state.turnPhase = "action";
        return;
      }
    }
  }
  if (state.turnPhase !== "finished") {
    if (isDouble && !gp.inJail) {
      addLog(state, "roll", `${gp.username} \u0449\u0435 \u0440\u0430\u0437 \u0445\u043E\u0434\u0438\u0442\u044C (\u0434\u0443\u0431\u043B\u044C ${d1}:${d2})!`);
      state.turnPhase = "roll";
    } else {
      state.turnPhase = "end_turn";
    }
  }
}
function placeCasinoBet(state, gp, color, amount) {
  if (state.turnPhase !== "action" || state.board[gp.position]?.type !== "casino") {
    return { ok: false, error: "You are not choosing a casino bet" };
  }
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > CASINO_MAX_BET) {
    return { ok: false, error: `\u0421\u0442\u0430\u0432\u043A\u0430 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u0432\u0456\u0434 1 \u0434\u043E ${fmtUsd(CASINO_MAX_BET)}` };
  }
  if (!["red", "black", "green"].includes(color)) {
    return { ok: false, error: "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0447\u0435\u0440\u0432\u043E\u043D\u0438\u0439, \u0447\u043E\u0440\u043D\u0438\u0439 \u0430\u0431\u043E \u0437\u0435\u043B\u0435\u043D\u0438\u0439 \u043A\u043E\u043B\u0456\u0440" };
  }
  if (gp.cash < amount) {
    return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438 \u0434\u043B\u044F \u0441\u0442\u0430\u0432\u043A\u0438" };
  }
  const result = ["red", "black", "green"][Math.floor(Math.random() * 3)];
  const colorNames = { red: "\u0447\u0435\u0440\u0432\u043E\u043D\u0435", black: "\u0447\u043E\u0440\u043D\u0435", green: "\u0437\u0435\u043B\u0435\u043D\u0435" };
  if (!spendCash(gp, amount)) return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438 \u0434\u043B\u044F \u0441\u0442\u0430\u0432\u043A\u0438" };
  if (result === color) {
    const payout = templePayout(gp, amount * (result === "green" ? 3 : 2));
    gp.cash += payout.amount;
    addLog(
      state,
      "event",
      `${gp.username} \u0441\u0442\u0430\u0432\u0438\u0442\u044C ${fmtUsd(amount)} \u043D\u0430 ${colorNames[color]}. \u0412\u0438\u043F\u0430\u043B\u043E ${colorNames[result]} \u2014 \u0432\u0438\u043F\u043B\u0430\u0442\u0430 ${fmtUsd(payout.amount)}${payout.note}.`
    );
  } else {
    addLog(
      state,
      "event",
      `${gp.username} \u0441\u0442\u0430\u0432\u0438\u0442\u044C ${fmtUsd(amount)} \u043D\u0430 ${colorNames[color]}. \u0412\u0438\u043F\u0430\u043B\u043E ${colorNames[result]} \u2014 \u0441\u0442\u0430\u0432\u043A\u0430 \u043F\u0440\u043E\u0433\u0440\u0430\u043B\u0430.`
    );
  }
  checkBankruptcy(state, gp);
  if (state.turnPhase !== "finished") {
    const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
    state.turnPhase = isDouble && !gp.inJail ? "roll" : "end_turn";
  }
  return { ok: true };
}
function buyCurrentTile(state, gp) {
  const tile = state.board[gp.position];
  if (!tile || !["property", "railroad", "utility"].includes(tile.type)) {
    return { ok: false, error: "This tile cannot be purchased" };
  }
  if (tile.ownerPlayerId !== null) {
    return { ok: false, error: "Tile is already owned" };
  }
  if (gp.cash < tile.price) {
    return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438. \u041E\u0444\u043E\u0440\u043C\u0456\u0442\u044C \u0431\u0430\u043D\u043A\u0456\u0432\u0441\u044C\u043A\u0438\u0439 \u043A\u0440\u0435\u0434\u0438\u0442 \u0430\u0431\u043E \u0432\u0438\u0441\u0442\u0430\u0432\u0442\u0435 \u043D\u0430 \u0430\u0443\u043A\u0446\u0456\u043E\u043D." };
  }
  if (!spendCash(gp, tile.price)) {
    return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438 \u0434\u043B\u044F \u043A\u0443\u043F\u0456\u0432\u043B\u0456" };
  }
  tile.ownerPlayerId = gp.id;
  addLog(state, "buy", `${gp.username} \u043A\u0443\u043F\u0443\u0454 \xAB${tileLabel(tile)}\xBB \u0437\u0430 ${fmtUsd(tile.price)}.`);
  const isDouble = state.lastDice.length === 2 && state.lastDice[0] === state.lastDice[1];
  if (isDouble && !gp.inJail) {
    addLog(state, "roll", `${gp.username} \u0449\u0435 \u0440\u0430\u0437 \u0445\u043E\u0434\u0438\u0442\u044C.`);
    state.turnPhase = "roll";
  } else {
    state.turnPhase = "end_turn";
  }
  return { ok: true };
}
function startAuction(state, tileIndex) {
  const tile = state.board[tileIndex];
  if (!tile || tile.ownerPlayerId !== null || tile.price <= 0) {
    return { ok: false, error: "Tile cannot be auctioned" };
  }
  const startPrice = Math.max(2e4, Math.floor(tile.price * 0.4));
  const minIncrement = 2e4;
  state.activeAuction = {
    tileIndex: tile.index,
    tileKey: tile.key,
    currentBid: startPrice,
    highestBidderId: null,
    highestBidderName: null,
    minIncrement,
    endsAt: new Date(Date.now() + 3e4).toISOString()
  };
  state.turnPhase = "auction";
  addLog(state, "auction", `\u0421\u0442\u0430\u0440\u0442\u0443\u0432\u0430\u0432 \u0430\u0443\u043A\u0446\u0456\u043E\u043D \u0437\u0430 \xAB${tileLabel(tile)}\xBB \u0432\u0456\u0434 ${fmtUsd(startPrice)}!`);
  const bots = state.players.filter((p) => p.isBot && !p.isBankrupt && p.cash >= startPrice + minIncrement);
  if (bots.length > 0) {
    const bidder = bots[Math.floor(Math.random() * bots.length)];
    const botBid = Math.min(Math.floor(tile.price * 0.8), startPrice + minIncrement);
    if (bidder.cash >= botBid) {
      state.activeAuction.currentBid = botBid;
      state.activeAuction.highestBidderId = bidder.id;
      state.activeAuction.highestBidderName = bidder.username;
      addLog(state, "auction", `${bidder.username} \u0440\u043E\u0431\u0438\u0442\u044C \u0441\u0442\u0430\u0432\u043A\u0443 ${fmtUsd(botBid)}.`);
    }
  }
  return { ok: true };
}
function placeBid(state, bidder, amount) {
  const auction = state.activeAuction;
  if (!auction || state.turnPhase !== "auction") {
    return { ok: false, error: "No active auction" };
  }
  const minRequired = auction.highestBidderId ? auction.currentBid + auction.minIncrement : auction.currentBid;
  if (amount < minRequired) {
    return { ok: false, error: `\u041C\u0456\u043D\u0456\u043C\u0430\u043B\u044C\u043D\u0430 \u0441\u0442\u0430\u0432\u043A\u0430: ${fmtUsd(minRequired)}` };
  }
  if (bidder.cash < amount) {
    return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438 \u0434\u043B\u044F \u0441\u0442\u0430\u0432\u043A\u0438" };
  }
  auction.currentBid = amount;
  auction.highestBidderId = bidder.id;
  auction.highestBidderName = bidder.username;
  addLog(state, "auction", `${bidder.username} \u043F\u0456\u0434\u043D\u0456\u043C\u0430\u0454 \u0441\u0442\u0430\u0432\u043A\u0443 \u0434\u043E ${fmtUsd(amount)}!`);
  const tile = state.board[auction.tileIndex];
  if (!bidder.isBot && tile) {
    const next = amount + auction.minIncrement;
    const rival = state.players.filter((p) => isStrongBot(p) && !p.isBankrupt && p.cash >= next + 1e5).map((p) => ({ p, value: strongBotTileValue(state, p, tile) })).filter((c) => c.value >= next).sort((a, b) => b.value - a.value)[0];
    if (rival) {
      auction.currentBid = next;
      auction.highestBidderId = rival.p.id;
      auction.highestBidderName = rival.p.username;
      addLog(state, "auction", `${rival.p.username} \u043F\u0435\u0440\u0435\u0431\u0438\u0432\u0430\u0454: ${fmtUsd(next)}.`);
    }
  }
  return { ok: true };
}
function resolveActiveAuction(state) {
  const auction = state.activeAuction;
  if (!auction || state.turnPhase !== "auction") {
    return { ok: false, error: "No active auction" };
  }
  const tile = state.board[auction.tileIndex];
  if (auction.highestBidderId !== null) {
    const winner = state.players.find((p) => p.id === auction.highestBidderId);
    if (winner && tile && spendCash(winner, auction.currentBid)) {
      tile.ownerPlayerId = winner.id;
      addLog(state, "auction", `${winner.username} \u0432\u0438\u0433\u0440\u0430\u0454 \u0430\u0443\u043A\u0446\u0456\u043E\u043D \u0437\u0430 ${fmtUsd(auction.currentBid)}!`);
    } else {
      addLog(state, "auction", `\u0410\u0443\u043A\u0446\u0456\u043E\u043D \u0441\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E: \u043F\u0435\u0440\u0435\u043C\u043E\u0436\u0435\u0446\u044C \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u043C\u0430\u0454 \u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438.`);
    }
  } else {
    addLog(state, "auction", `\u0410\u0443\u043A\u0446\u0456\u043E\u043D \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E \u0431\u0435\u0437 \u0441\u0442\u0430\u0432\u043E\u043A.`);
  }
  state.activeAuction = null;
  state.turnPhase = "end_turn";
  return { ok: true };
}
function buildHouseOnTile(state, gp, tileIndex) {
  if (state.currentTurnGamePlayerId !== gp.id || state.turnPhase === "waiting" || state.turnPhase === "finished") {
    return { ok: false, error: "\u0411\u0443\u0434\u0443\u0432\u0430\u0442\u0438 \u043C\u043E\u0436\u043D\u0430 \u043B\u0438\u0448\u0435 \u043F\u0456\u0434 \u0447\u0430\u0441 \u0441\u0432\u043E\u0433\u043E \u0445\u043E\u0434\u0443" };
  }
  if (gp.lastBuildTurnNumber === state.turnNumber) {
    return { ok: false, error: "\u0417\u0430 \u043E\u0434\u0438\u043D \u043A\u0438\u0434\u043E\u043A \u043C\u043E\u0436\u043D\u0430 \u043F\u043E\u0431\u0443\u0434\u0443\u0432\u0430\u0442\u0438 \u043B\u0438\u0448\u0435 \u043E\u0434\u043D\u0443 \u0444\u0456\u043B\u0456\u044E. \u0414\u0443\u0431\u043B\u044C \u0434\u0430\u0454 \u0449\u0435 \u043E\u0434\u043D\u0443." };
  }
  const tile = state.board[tileIndex];
  if (!tile || tile.type !== "property" || tile.ownerPlayerId !== gp.id) {
    return { ok: false, error: "\u0412\u0438 \u043D\u0435 \u0432\u043E\u043B\u043E\u0434\u0456\u0454\u0442\u0435 \u0446\u0456\u0454\u044E \u043A\u043B\u0456\u0442\u0438\u043D\u043A\u043E\u044E" };
  }
  if (tile.isMortgaged) {
    return { ok: false, error: "\u041D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0431\u0443\u0434\u0443\u0432\u0430\u0442\u0438 \u043D\u0430 \u0437\u0430\u043A\u043B\u0430\u0434\u0435\u043D\u043E\u043C\u0443 \u0431\u0456\u0437\u043D\u0435\u0441\u0456" };
  }
  if (!ownsFullColorGroup(state.board, gp.id, tile.colorGroup)) {
    return { ok: false, error: "\u0421\u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0437\u0431\u0435\u0440\u0456\u0442\u044C \u0443\u0441\u0456 \u043E\u0431'\u0454\u043A\u0442\u0438 \u0446\u0456\u0454\u0457 \u043A\u043E\u043B\u044C\u043E\u0440\u043E\u0432\u043E\u0457 \u0433\u0440\u0443\u043F\u0438" };
  }
  if (!canBuildOnLowestGroupLevel(state.board, tile)) {
    return { ok: false, error: "\u0411\u0443\u0434\u0443\u0439\u0442\u0435 \u0440\u0456\u0432\u043D\u043E\u043C\u0456\u0440\u043D\u043E: \u0441\u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u043F\u0456\u0434\u0432\u0438\u0449\u0443\u0439\u0442\u0435 \u043E\u0431'\u0454\u043A\u0442 \u0456\u0437 \u043D\u0430\u0439\u043D\u0438\u0436\u0447\u0438\u043C \u0440\u0456\u0432\u043D\u0435\u043C \u0443 \u0433\u0440\u0443\u043F\u0456" };
  }
  if (tile.houses >= 5) {
    return { ok: false, error: "\u0414\u043E\u0441\u044F\u0433\u043D\u0443\u0442\u043E \u043C\u0430\u043A\u0441\u0438\u043C\u0430\u043B\u044C\u043D\u0438\u0439 5 \u0440\u0456\u0432\u0435\u043D\u044C \u0444\u0456\u043B\u0456\u0439" };
  }
  if (gp.cash < tile.houseCost) {
    return { ok: false, error: `\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E ${fmtUsd(tile.houseCost)} \u0434\u043B\u044F \u0431\u0443\u0434\u0456\u0432\u043D\u0438\u0446\u0442\u0432\u0430 \u0444\u0456\u043B\u0456\u0457` };
  }
  if (!spendCash(gp, tile.houseCost)) {
    return { ok: false, error: `\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E ${fmtUsd(tile.houseCost)} \u0434\u043B\u044F \u0431\u0443\u0434\u0456\u0432\u043D\u0438\u0446\u0442\u0432\u0430 \u0444\u0456\u043B\u0456\u0457` };
  }
  tile.houses += 1;
  gp.lastBuildTurnNumber = state.turnNumber;
  addLog(state, "buy", `${gp.username} \u0431\u0443\u0434\u0443\u0454 \u0444\u0456\u043B\u0456\u044E ${tile.houses} \u0440\u0456\u0432\u043D\u044F \u043D\u0430 \xAB${tileLabel(tile)}\xBB (-${fmtUsd(tile.houseCost)}).`);
  return { ok: true };
}
function toggleMortgageTile(state, gp, tileIndex) {
  const tile = state.board[tileIndex];
  if (!tile || tile.ownerPlayerId !== gp.id) {
    return { ok: false, error: "\u0412\u0438 \u043D\u0435 \u0432\u043E\u043B\u043E\u0434\u0456\u0454\u0442\u0435 \u0446\u0456\u0454\u044E \u043A\u043B\u0456\u0442\u0438\u043D\u043A\u043E\u044E" };
  }
  if (tile.houses > 0) {
    return { ok: false, error: "\u041D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0437\u0430\u043A\u043B\u0430\u0441\u0442\u0438 \u0430\u043A\u0442\u0438\u0432 \u0456\u0437 \u043F\u043E\u0431\u0443\u0434\u043E\u0432\u0430\u043D\u0438\u043C\u0438 \u0444\u0456\u043B\u0456\u044F\u043C\u0438" };
  }
  if (!tile.isMortgaged) {
    const payout = Math.floor(tile.price * 0.5);
    tile.isMortgaged = true;
    gp.cash += payout;
    addLog(state, "loan", `${gp.username} \u0437\u0430\u043A\u043B\u0430\u0434\u0430\u0454 \xAB${tileLabel(tile)}\xBB \u0456 \u043E\u0442\u0440\u0438\u043C\u0443\u0454 +${fmtUsd(payout)}.`);
  } else {
    const cost = Math.ceil(tile.price * 0.55);
    if (gp.cash < cost) {
      return { ok: false, error: `\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E ${fmtUsd(cost)} \u0434\u043B\u044F \u0432\u0438\u043A\u0443\u043F\u0443 \u0456\u0437 \u0437\u0430\u0441\u0442\u0430\u0432\u0438` };
    }
    tile.isMortgaged = false;
    if (!spendCash(gp, cost)) return { ok: false, error: `\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E ${fmtUsd(cost)} \u0434\u043B\u044F \u0432\u0438\u043A\u0443\u043F\u0443 \u0456\u0437 \u0437\u0430\u0441\u0442\u0430\u0432\u0438` };
    addLog(state, "loan", `${gp.username} \u0432\u0438\u043A\u0443\u043F\u0430\u0454 \xAB${tileLabel(tile)}\xBB \u0456\u0437 \u0437\u0430\u0441\u0442\u0430\u0432\u0438 \u0437\u0430 ${fmtUsd(cost)}.`);
  }
  return { ok: true };
}
function takeLoan(state, gp, amount, creditLimit) {
  if (gp.debt + amount > creditLimit) {
    return { ok: false, error: `\u041F\u0435\u0440\u0435\u0432\u0438\u0449\u0435\u043D\u043E \u043A\u0440\u0435\u0434\u0438\u0442\u043D\u0438\u0439 \u043B\u0456\u043C\u0456\u0442 (\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E ${fmtUsd(Math.max(0, creditLimit - gp.debt))})` };
  }
  gp.debt += amount;
  gp.cash += amount;
  addLog(state, "loan", `${gp.username} \u0431\u0435\u0440\u0435 \u043A\u0440\u0435\u0434\u0438\u0442 \u0443 \u0431\u0430\u043D\u043A\u0443 \u043D\u0430 ${fmtUsd(amount)} (\u0431\u043E\u0440\u0433: ${fmtUsd(gp.debt)}).`);
  return { ok: true };
}
function repayLoan(state, gp, amount) {
  const payAmount = Math.min(amount, gp.debt);
  if (payAmount <= 0) {
    return { ok: false, error: "\u0410\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0431\u043E\u0440\u0433\u0443 \u043D\u0435\u043C\u0430\u0454" };
  }
  if (gp.cash < payAmount) {
    return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438 \u0434\u043B\u044F \u043F\u043E\u0433\u0430\u0448\u0435\u043D\u043D\u044F" };
  }
  if (!spendCash(gp, payAmount)) return { ok: false, error: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043D\u044C\u043E \u0433\u043E\u0442\u0456\u0432\u043A\u0438 \u0434\u043B\u044F \u043F\u043E\u0433\u0430\u0448\u0435\u043D\u043D\u044F" };
  gp.debt -= payAmount;
  addLog(state, "loan", `${gp.username} \u043F\u043E\u0433\u0430\u0448\u0430\u0454 ${fmtUsd(payAmount)} \u043A\u0440\u0435\u0434\u0438\u0442\u0443 (\u0437\u0430\u043B\u0438\u0448\u043E\u043A: ${fmtUsd(gp.debt)}).`);
  return { ok: true };
}
function proposeTrade(state, fromPlayer, toPlayer, offerCash, offerTileIndices, requestCash, requestTileIndices) {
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
  const trade = {
    id: state.nextTradeId++,
    fromGamePlayerId: fromPlayer.id,
    fromUsername: fromPlayer.username,
    toGamePlayerId: toPlayer.id,
    toUsername: toPlayer.username,
    offerCash,
    offerTileIndices,
    requestCash,
    requestTileIndices,
    status: "pending"
  };
  state.pendingTrades.push(trade);
  addLog(state, "trade", `${fromPlayer.username} \u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454 \u0443\u0433\u043E\u0434\u0443 \u0433\u0440\u0430\u0432\u0446\u044E ${toPlayer.username}.`);
  if (toPlayer.isBot) {
    const offerValue = offerCash + offerTileIndices.reduce((s, i) => s + (state.board[i]?.price ?? 0), 0);
    const requestValue = requestCash + requestTileIndices.reduce((s, i) => s + (state.board[i]?.price ?? 0), 0);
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
function respondTrade(state, tradeId, responderId, accept) {
  const trade = state.pendingTrades.find((t) => t.id === tradeId && t.status === "pending");
  if (!trade) return { ok: false, error: "Trade offer not found" };
  if (trade.toGamePlayerId !== responderId) return { ok: false, error: "Not authorized" };
  if (!accept) {
    trade.status = "declined";
    addLog(state, "trade", `${trade.toUsername} \u0432\u0456\u0434\u0445\u0438\u043B\u044F\u0454 \u0443\u0433\u043E\u0434\u0443 \u0432\u0456\u0434 ${trade.fromUsername}.`);
    return { ok: true };
  }
  const fromP = state.players.find((p) => p.id === trade.fromGamePlayerId);
  const toP = state.players.find((p) => p.id === trade.toGamePlayerId);
  if (!fromP || !toP) return { ok: false, error: "Player missing" };
  if (fromP.cash < trade.offerCash || toP.cash < trade.requestCash) {
    trade.status = "declined";
    return { ok: false, error: "Insufficient cash" };
  }
  const stillOwned = !fromP.isBankrupt && !toP.isBankrupt && trade.offerTileIndices.every((idx) => state.board[idx]?.ownerPlayerId === fromP.id) && trade.requestTileIndices.every((idx) => state.board[idx]?.ownerPlayerId === toP.id);
  if (!stillOwned) {
    trade.status = "declined";
    addLog(state, "trade", `\u0423\u0433\u043E\u0434\u0443 \u043C\u0456\u0436 ${fromP.username} \u0442\u0430 ${toP.username} \u0441\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E: \u0430\u043A\u0442\u0438\u0432\u0438 \u0432\u0436\u0435 \u0437\u043C\u0456\u043D\u0438\u043B\u0438 \u0432\u043B\u0430\u0441\u043D\u0438\u043A\u0430.`);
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
  addLog(state, "trade", `\u0423\u0433\u043E\u0434\u0443 \u043C\u0456\u0436 ${fromP.username} \u0442\u0430 ${toP.username} \u0443\u043A\u043B\u0430\u0434\u0435\u043D\u043E!`);
  return { ok: true };
}
var isStrongBot = (gp) => !!gp && gp.isBot && gp.botLevel === "strong";
function strongBotTileValue(state, bot, tile) {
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
function strongBotSeekSet(state, bot) {
  for (const tile of state.board) {
    if (tile.type !== "property" || tile.ownerPlayerId === null || tile.ownerPlayerId === bot.id || tile.houses > 0) continue;
    const group = state.board.filter((t) => t.type === "property" && t.colorGroup === tile.colorGroup);
    if (group.length < 2 || !group.every((t) => t.index === tile.index || t.ownerPlayerId === bot.id)) continue;
    const owner = state.players.find((p) => p.id === tile.ownerPlayerId);
    if (!owner || owner.isBankrupt) continue;
    const askedBefore = state.pendingTrades.some(
      (tr) => tr.fromGamePlayerId === bot.id && tr.toGamePlayerId === owner.id && tr.requestTileIndices.includes(tile.index)
    );
    if (askedBefore) continue;
    const offer = Math.round(tile.price * 1.7 / 1e4) * 1e4;
    if (bot.cash < offer + 2e5) continue;
    proposeTrade(state, bot, owner, offer, [], 0, [tile.index]);
    return;
  }
}
function strongBotFundBuilding(state, bot) {
  const thinSet = state.board.find(
    (t) => t.type === "property" && t.ownerPlayerId === bot.id && !t.isMortgaged && t.houses < 3 && ownsFullColorGroup(state.board, bot.id, t.colorGroup)
  );
  if (!thinSet) return;
  const target = thinSet.houseCost * 2 + 25e4;
  const spare = state.board.filter(
    (t) => t.ownerPlayerId === bot.id && !t.isMortgaged && t.houses === 0 && !(t.type === "property" && ownsFullColorGroup(state.board, bot.id, t.colorGroup))
  ).sort((a, b) => a.price - b.price);
  for (const t of spare) {
    if (bot.cash >= target) break;
    toggleMortgageTile(state, bot, t.index);
  }
}
function executeSingleBotTurn(state, bot, creditLimit) {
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
        placeCasinoBet(state, bot, "red", Math.min(1e3, bot.cash));
      } else if (bot.cash > 0) {
        const colors = ["red", "black", "green"];
        placeCasinoBet(state, bot, colors[Math.floor(Math.random() * colors.length)], Math.min(1e5, bot.cash));
      } else {
        state.turnPhase = "end_turn";
      }
    } else if (getPendingLandingCharge(state, bot)) {
      const charge = getPendingLandingCharge(state, bot);
      let shortfall = Math.max(0, charge.amount - bot.cash);
      const availableCredit = Math.max(0, creditLimit - bot.debt);
      if (shortfall > 0 && availableCredit > 0) {
        const borrowed = Math.min(shortfall, availableCredit);
        takeLoan(state, bot, borrowed, creditLimit);
        shortfall = Math.max(0, charge.amount - bot.cash);
      }
      if (shortfall > 0) {
        const mortgageable = state.board.filter(
          (candidate) => candidate.ownerPlayerId === bot.id && !candidate.isMortgaged && candidate.houses === 0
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
      const reserve = 6e4;
      const wanted = strongBotTileValue(state, bot, tile) > tile.price * 1.05;
      if (bot.cash < tile.price + reserve && wanted) {
        const need = tile.price + reserve - bot.cash;
        if (bot.debt + need <= creditLimit) takeLoan(state, bot, need, creditLimit);
      }
      if (bot.cash >= tile.price + (wanted ? 0 : reserve)) buyCurrentTile(state, bot);
      else state.turnPhase = "end_turn";
    } else if (tile && tile.ownerPlayerId === null && tile.price > 0) {
      if (bot.cash >= tile.price + 15e4) {
        buyCurrentTile(state, bot);
      } else if (bot.cash < tile.price && bot.debt + 3e5 <= creditLimit && tile.price >= 18e4) {
        takeLoan(state, bot, 3e5, creditLimit);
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
    for (let built = 0; built < 6; built++) {
      const options = state.board.filter(
        (t) => t.type === "property" && t.ownerPlayerId === bot.id && !t.isMortgaged && t.houses < 5 && ownsFullColorGroup(state.board, bot.id, t.colorGroup) && canBuildOnLowestGroupLevel(state.board, t) && bot.cash >= t.houseCost + 25e4
      );
      if (!options.length) break;
      options.sort((a, b) => a.houses - b.houses || b.baseRent - a.baseRent);
      if (!buildHouseOnTile(state, bot, options[0].index).ok) break;
    }
    if (bot.debt > 0 && bot.cash > 12e5) repayLoan(state, bot, Math.min(bot.debt, bot.cash - 9e5));
    return;
  }
  if (bot.cash > 6e5) {
    const buildable = state.board.find(
      (t) => t.type === "property" && t.ownerPlayerId === bot.id && !t.isMortgaged && t.houses < 5 && ownsFullColorGroup(state.board, bot.id, t.colorGroup) && canBuildOnLowestGroupLevel(state.board, t) && bot.cash >= t.houseCost + 3e5
    );
    if (buildable) {
      buildHouseOnTile(state, bot, buildable.index);
    }
  }
  if (bot.debt > 0 && bot.cash > 9e5) {
    repayLoan(state, bot, Math.min(bot.debt, 2e5));
  }
}
function advanceTurn(state) {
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
    if (nextIdx <= currentIdx && state.roundNumber !== void 0) {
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
    state.turnStartedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (nextPlayer.skipNextTurn) {
      nextPlayer.skipNextTurn = false;
      addLog(state, "event", `${nextPlayer.username} \u043F\u0440\u043E\u043F\u0443\u0441\u043A\u0430\u0454 \u0445\u0456\u0434 \u0447\u0435\u0440\u0435\u0437 \u043A\u043B\u0456\u0442\u0438\u043D\u043A\u0443 \xAB\u041F\u0440\u043E\u043F\u0443\u0441\u043A\xBB.`);
      continue;
    }
    if (nextPlayer.moveBackwardNextTurn) {
      nextPlayer.moveBackwardNextTurn = false;
      nextPlayer.moveBackwardOnNextMove = true;
    }
    state.turnPhase = "roll";
    break;
  }
  state.turnStartedAt = (/* @__PURE__ */ new Date()).toISOString();
}
function finishOnRoundLimit(state, limit) {
  const alive = state.players.filter((p) => !p.isBankrupt);
  if (alive.length === 0) return;
  const best = alive.reduce((a, b) => calculateNetWorth(state, b) > calculateNetWorth(state, a) ? b : a);
  state.roundNumber = limit;
  state.winnerGamePlayerId = best.id;
  state.turnPhase = "finished";
  state.activeAuction = null;
  delete state.pendingEventCardChoice;
  addLog(state, "system", `\u041C\u0438\u043D\u0443\u043B\u043E ${limit} \u043A\u0456\u043B \u2014 \u043F\u0430\u0440\u0442\u0456\u044E \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E. \u041F\u0435\u0440\u0435\u043C\u0430\u0433\u0430\u0454 ${best.username} \u0437 \u043D\u0430\u0439\u0431\u0456\u043B\u044C\u0448\u0438\u043C \u043A\u0430\u043F\u0456\u0442\u0430\u043B\u043E\u043C.`);
}
var BOT_TURN_DELAY_MS = 3200;
function isBotTurnPending(state) {
  if (state.turnPhase !== "roll" || state.winnerGamePlayerId !== null) return false;
  const current = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  return !!current && current.isBot && !current.isBankrupt;
}
function botTurnDueAt(state) {
  if (!isBotTurnPending(state)) return null;
  const started = Date.parse(state.turnStartedAt ?? "");
  return (Number.isFinite(started) ? started : 0) + BOT_TURN_DELAY_MS;
}
var MIN_TURN_TIMER_SEC = 10;
function turnDeadlineAt(state, turnTimerSec) {
  if (!["roll", "action", "event_card_choice"].includes(state.turnPhase)) return null;
  if (state.winnerGamePlayerId !== null) return null;
  const current = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!current || current.isBot || current.isBankrupt) return null;
  const started = Date.parse(state.turnStartedAt ?? "");
  if (!Number.isFinite(started)) return null;
  const seconds = Math.max(MIN_TURN_TIMER_SEC, Math.floor(turnTimerSec) || 0);
  return started + seconds * 1e3;
}
function eliminateForTimeout(state) {
  const gp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!gp || gp.isBankrupt) return;
  addLog(state, "system", `${gp.username} \u043D\u0435 \u0437\u0440\u043E\u0431\u0438\u0432 \u0445\u0456\u0434 \u0432\u0447\u0430\u0441\u043D\u043E: \u0447\u0430\u0441 \u0432\u0438\u0439\u0448\u043E\u0432, \u0433\u0440\u0430\u0432\u0435\u0446\u044C \u0432\u0438\u0431\u0443\u0432\u0430\u0454 \u0437 \u043C\u0430\u0442\u0447\u0443.`);
  delete state.pendingEventCardChoice;
  declarePlayerBankruptcy(state, gp);
  if (state.turnPhase !== "finished") advanceTurn(state);
}
function removePlayerFromMatch(state, gamePlayerId, reason) {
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
  if (state.turnPhase === "finished") return true;
  if (wasCurrent) {
    delete state.pendingEventCardChoice;
    if (phaseBefore === "auction") state.activeAuction = null;
    advanceTurn(state);
  } else {
    state.turnPhase = phaseBefore;
  }
  return true;
}
function runPendingBotTurn(state, creditLimit) {
  if (!isBotTurnPending(state)) return;
  const bot = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  executeSingleBotTurn(state, bot, creditLimit);
  if (state.winnerGamePlayerId !== null || state.turnPhase === "finished") return;
  advanceTurn(state);
}

// src/lib/monopoly-engine.test.ts
var START_CASH = 2e6;
var CREDIT_LIMIT = 1e6;
var JAIL_INDEX = 13;
function player(id, overrides = {}) {
  return {
    id,
    playerId: overrides.isBot ? null : 100 + id,
    username: `P${id}`,
    isBot: false,
    color: "#fff",
    position: 0,
    cash: START_CASH,
    debt: 0,
    loanInterestDue: 0,
    inJail: false,
    jailTurns: 0,
    isBankrupt: false,
    isVip: false,
    activeTitle: "",
    tokenSkin: "classic",
    diceSkin: "classic",
    ...overrides
  };
}
function game(players = [player(1), player(2)]) {
  return {
    players,
    board: createInitialBoard(),
    jackpotPool: 0,
    currentTurnGamePlayerId: players[0].id,
    turnPhase: "roll",
    lastDice: [1, 2],
    turnNumber: 1,
    turnStartedAt: (/* @__PURE__ */ new Date()).toISOString(),
    winnerGamePlayerId: null,
    activeAuction: null,
    pendingTrades: [],
    recentEvents: [],
    nextLogId: 1,
    nextTradeId: 1
  };
}
function streetGroup(state) {
  const groups = /* @__PURE__ */ new Map();
  for (const t of state.board) {
    if (t.type !== "property") continue;
    groups.set(t.colorGroup, [...groups.get(t.colorGroup) ?? [], t]);
  }
  const group = [...groups.values()].filter((g) => g.length >= 2 && ownsFullColorGroupCandidate(g)).sort((a, b) => a[0].price - b[0].price)[0];
  assert.ok(group, "board has a buildable colour group");
  return group;
}
function ownsFullColorGroupCandidate(g) {
  return !["special", "guild", "railroad", "utility"].includes(g[0].colorGroup);
}
function give(state, owner, tiles) {
  for (const t of tiles) state.board[t.index].ownerPlayerId = owner.id;
}
function totalCash(state) {
  return state.players.reduce((s, p) => s + p.cash, 0) + (state.jackpotPool ?? 0);
}
function nextRoll(state, gp, total) {
  state.nextRollOverride = { gamePlayerId: gp.id, total };
}
describe("board", () => {
  test("has every tile at its own index and unique keys", () => {
    const board = createInitialBoard();
    assert.equal(board.length, BOARD_SIZE);
    board.forEach((t, i) => assert.equal(t.index, i));
    assert.equal(new Set(board.map((t) => t.key)).size, board.length);
    assert.equal(board[0].type, "go");
    assert.equal(board[JAIL_INDEX].type, "jail");
  });
  test("starts with nothing owned, built or mortgaged", () => {
    for (const t of createInitialBoard()) {
      assert.equal(t.ownerPlayerId, null);
      assert.equal(t.houses, 0);
      assert.equal(t.isMortgaged, false);
    }
  });
});
describe("rent", () => {
  test("base rent, double for a full group, ladder with branches", () => {
    const s = game();
    const [a, b] = [s.players[0], s.players[1]];
    const group = streetGroup(s);
    const street = s.board[group[0].index];
    give(s, a, [group[0]]);
    assert.equal(calculateRent(s.board, street, 7), street.baseRent);
    give(s, a, group);
    assert.ok(ownsFullColorGroup(s.board, a.id, street.colorGroup));
    assert.equal(calculateRent(s.board, street, 7), street.baseRent * 2);
    const ladder = [5, 15, 45, 90, 135];
    for (let level = 1; level <= 5; level++) {
      street.houses = level;
      assert.equal(calculateRent(s.board, street, 7), street.baseRent * ladder[level - 1]);
    }
    assert.notEqual(b.id, a.id);
  });
  test("no rent on a mortgaged tile, and mortgaging breaks the group bonus", () => {
    const s = game();
    const a = s.players[0];
    const group = streetGroup(s);
    give(s, a, group);
    s.board[group[1].index].isMortgaged = true;
    assert.equal(calculateRent(s.board, s.board[group[1].index], 7), 0);
    assert.equal(calculateRent(s.board, s.board[group[0].index], 7), group[0].baseRent);
  });
  test("railroad rent doubles with each one owned", () => {
    const s = game();
    const roads = s.board.filter((t) => t.type === "railroad");
    if (roads.length === 0) return;
    give(s, s.players[0], roads);
    assert.equal(calculateRent(s.board, roads[0], 7), 25e3 * 2 ** (roads.length - 1));
  });
  test("landing on someone's street asks for rent and paying moves exactly that money", () => {
    const s = game();
    const [owner, visitor] = s.players;
    const street = streetGroup(s)[0];
    give(s, owner, [street]);
    s.currentTurnGamePlayerId = visitor.id;
    visitor.position = street.index - 3;
    nextRoll(s, visitor, 3);
    const before = totalCash(s);
    rollDiceForPlayer(s, visitor);
    assert.equal(visitor.position, street.index);
    const charge = getPendingLandingCharge(s, visitor);
    assert.deepEqual(charge && [charge.type, charge.amount], ["rent", street.baseRent]);
    const visitorCash = visitor.cash;
    assert.equal(payLandingCharge(s, visitor).ok, true);
    assert.equal(visitor.cash, visitorCash - street.baseRent);
    assert.equal(totalCash(s), before, "rent only moves money between players and the jackpot");
    assert.equal(s.turnPhase, "end_turn");
  });
  test("rent that cannot be paid changes nothing", () => {
    const s = game();
    const [owner, visitor] = s.players;
    const street = streetGroup(s)[0];
    give(s, owner, [street]);
    visitor.position = street.index;
    visitor.cash = street.baseRent - 1;
    s.currentTurnGamePlayerId = visitor.id;
    s.turnPhase = "action";
    const ownerCash = owner.cash;
    assert.equal(payLandingCharge(s, visitor).ok, false);
    assert.equal(visitor.cash, street.baseRent - 1);
    assert.equal(owner.cash, ownerCash);
  });
  test("bankruptcy is offered only when cash, credit and mortgages cannot cover the charge", () => {
    const s = game();
    const p = s.players[0];
    p.cash = 0;
    assert.equal(canDeclareBankruptcyForCharge(s, p, CREDIT_LIMIT, CREDIT_LIMIT), false);
    assert.equal(canDeclareBankruptcyForCharge(s, p, CREDIT_LIMIT + 1, CREDIT_LIMIT), true);
  });
});
describe("buying", () => {
  test("buys a free street for its price", () => {
    const s = game();
    const p = s.players[0];
    const street = streetGroup(s)[0];
    p.position = street.index;
    s.turnPhase = "action";
    s.lastDice = [1, 2];
    assert.equal(buyCurrentTile(s, p).ok, true);
    assert.equal(s.board[street.index].ownerPlayerId, p.id);
    assert.equal(p.cash, START_CASH - street.price);
    assert.equal(s.turnPhase, "end_turn");
  });
  test("a double lets the buyer roll again", () => {
    const s = game();
    const p = s.players[0];
    p.position = streetGroup(s)[0].index;
    s.lastDice = [3, 3];
    buyCurrentTile(s, p);
    assert.equal(s.turnPhase, "roll");
  });
  test("cannot buy an owned tile, a non-street, or without the cash", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    give(s, b, [street]);
    a.position = street.index;
    assert.equal(buyCurrentTile(s, a).ok, false);
    a.position = 0;
    assert.equal(buyCurrentTile(s, a).ok, false);
    const other = streetGroup(s)[1];
    a.position = other.index;
    a.cash = other.price - 1;
    assert.equal(buyCurrentTile(s, a).ok, false);
    assert.equal(a.cash, other.price - 1);
    assert.equal(s.board[other.index].ownerPlayerId, null);
  });
});
describe("building", () => {
  let s;
  let p;
  let group;
  beforeEach(() => {
    s = game();
    p = s.players[0];
    p.cash = 5e7;
    group = streetGroup(s);
  });
  test("needs the whole colour group", () => {
    give(s, p, [group[0]]);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
    give(s, p, group);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    assert.equal(s.board[group[0].index].houses, 1);
    assert.equal(p.cash, 5e7 - group[0].houseCost);
  });
  test("only one branch per turn, and only on your own turn", () => {
    give(s, p, group);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, false);
    s.turnNumber += 1;
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, true);
    s.turnNumber += 1;
    s.currentTurnGamePlayerId = s.players[1].id;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
  });
  test("a double gives one more branch in the same turn", () => {
    give(s, p, group);
    p.position = 0;
    s.turnPhase = "roll";
    nextRoll(s, p, 2);
    rollDiceForPlayer(s, p);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, false);
    s.turnPhase = "roll";
    nextRoll(s, p, 3);
    rollDiceForPlayer(s, p);
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, true);
    assert.equal(buildHouseOnTile(s, p, group[2]?.index ?? group[0].index).ok, false);
  });
  test("must build evenly and stops at level 5", () => {
    give(s, p, group);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    s.turnNumber += 1;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false, "uneven build refused");
    for (const t of group) s.board[t.index].houses = 5;
    s.turnNumber += 1;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
  });
  test("not on a mortgaged street", () => {
    give(s, p, group);
    s.board[group[0].index].isMortgaged = true;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
  });
});
describe("mortgage", () => {
  test("pays half the price, buying back costs 55%", () => {
    const s = game();
    const p = s.players[0];
    const street = streetGroup(s)[0];
    give(s, p, [street]);
    assert.equal(toggleMortgageTile(s, p, street.index).ok, true);
    assert.equal(p.cash, START_CASH + Math.floor(street.price * 0.5));
    assert.equal(toggleMortgageTile(s, p, street.index).ok, true);
    assert.equal(p.cash, START_CASH + Math.floor(street.price * 0.5) - Math.ceil(street.price * 0.55));
    assert.equal(s.board[street.index].isMortgaged, false);
  });
  test("not with branches, not someone else's, and buy-back needs the cash", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    give(s, a, [street]);
    assert.equal(toggleMortgageTile(s, b, street.index).ok, false);
    s.board[street.index].houses = 1;
    assert.equal(toggleMortgageTile(s, a, street.index).ok, false);
    s.board[street.index].houses = 0;
    toggleMortgageTile(s, a, street.index);
    a.cash = 0;
    assert.equal(toggleMortgageTile(s, a, street.index).ok, false);
    assert.equal(s.board[street.index].isMortgaged, true, "stays mortgaged when buy-back fails");
  });
});
describe("bank loans", () => {
  test("respects the credit limit and repays", () => {
    const s = game();
    const p = s.players[0];
    assert.equal(takeLoan(s, p, CREDIT_LIMIT, CREDIT_LIMIT).ok, true);
    assert.equal(takeLoan(s, p, 1, CREDIT_LIMIT).ok, false);
    assert.equal(p.debt, CREDIT_LIMIT);
    assert.equal(repayLoan(s, p, 4e5).ok, true);
    assert.equal(p.debt, 6e5);
    assert.equal(p.cash, START_CASH + CREDIT_LIMIT - 4e5);
    assert.equal(repayLoan(s, p, 1e7).ok, true, "repaying more than owed repays the rest");
    assert.equal(p.debt, 0);
    assert.equal(repayLoan(s, p, 1).ok, false);
  });
  test("passing Start pays 200 000 and charges 10% interest on debt", () => {
    const s = game();
    const p = s.players[0];
    p.position = BOARD_SIZE - 2;
    p.debt = 5e5;
    nextRoll(s, p, 3);
    rollDiceForPlayer(s, p);
    assert.equal(p.position, 1);
    assert.equal(p.cash, START_CASH + 2e5 - 5e4);
  });
});
describe("auction", () => {
  test("highest bid wins the street and pays for it", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    assert.equal(startAuction(s, street.index).ok, true);
    const start = s.activeAuction.currentBid;
    assert.equal(placeBid(s, a, start - 1).ok, false, "below the opening bid");
    assert.equal(placeBid(s, a, start).ok, true);
    assert.equal(placeBid(s, b, start + 1).ok, false, "below the minimum raise");
    assert.equal(placeBid(s, b, start + 2e4).ok, true);
    assert.equal(resolveActiveAuction(s).ok, true);
    assert.equal(s.board[street.index].ownerPlayerId, b.id);
    assert.equal(b.cash, START_CASH - start - 2e4);
    assert.equal(a.cash, START_CASH);
    assert.equal(s.activeAuction, null);
  });
  test("a winner who can no longer pay gets nothing", () => {
    const s = game();
    const a = s.players[0];
    const street = streetGroup(s)[0];
    startAuction(s, street.index);
    placeBid(s, a, s.activeAuction.currentBid);
    a.cash = 0;
    resolveActiveAuction(s);
    assert.equal(s.board[street.index].ownerPlayerId, null);
    assert.equal(a.cash, 0);
  });
  test("cannot auction an owned street", () => {
    const s = game();
    const street = streetGroup(s)[0];
    give(s, s.players[0], [street]);
    assert.equal(startAuction(s, street.index).ok, false);
  });
});
describe("trades", () => {
  test("an accepted trade swaps cash and streets", () => {
    const s = game();
    const [a, b] = s.players;
    const [x, y] = streetGroup(s);
    give(s, a, [x]);
    give(s, b, [y]);
    assert.equal(proposeTrade(s, a, b, 1e5, [x.index], 0, [y.index]).ok, true);
    assert.equal(respondTrade(s, 1, b.id, true).ok, true);
    assert.equal(s.board[x.index].ownerPlayerId, b.id);
    assert.equal(s.board[y.index].ownerPlayerId, a.id);
    assert.equal(a.cash, START_CASH - 1e5);
    assert.equal(b.cash, START_CASH + 1e5);
  });
  test("only the receiver can answer, and a declined trade changes nothing", () => {
    const s = game([player(1), player(2), player(3)]);
    const [a, b, c] = s.players;
    proposeTrade(s, a, b, 1e5, [], 0, []);
    assert.equal(respondTrade(s, 1, c.id, true).ok, false);
    assert.equal(respondTrade(s, 1, b.id, false).ok, true);
    assert.equal(respondTrade(s, 1, b.id, true).ok, false, "already answered");
    assert.equal(a.cash, START_CASH);
  });
  test("cannot offer streets you do not own or cash you do not have", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    assert.equal(proposeTrade(s, a, b, 0, [street.index], 0, []).ok, false);
    assert.equal(proposeTrade(s, a, b, START_CASH + 1, [], 0, []).ok, false);
    assert.equal(proposeTrade(s, a, a, 0, [], 0, []).ok, false);
  });
  test("a stale offer whose street was sold meanwhile is refused and moves no money", () => {
    const s = game([player(1), player(2), player(3)]);
    const [a, b, c] = s.players;
    const street = streetGroup(s)[0];
    give(s, a, [street]);
    proposeTrade(s, a, b, 0, [street.index], 5e5, []);
    proposeTrade(s, a, c, 0, [street.index], 1e5, []);
    assert.equal(respondTrade(s, 2, c.id, true).ok, true);
    assert.equal(respondTrade(s, 1, b.id, true).ok, false);
    assert.equal(b.cash, START_CASH);
    assert.equal(a.cash, START_CASH + 1e5);
    assert.equal(s.board[street.index].ownerPlayerId, c.id);
  });
});
describe("jail and special tiles", () => {
  let realRandom;
  beforeEach(() => {
    realRandom = Math.random;
  });
  afterEach(() => {
    Math.random = realRandom;
  });
  test("a prisoner gets three free tries at a double, then must pay bail", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX;
    p.inJail = true;
    for (let i = 1; i <= JAIL_FREE_TRIES; i++) {
      s.turnPhase = "roll";
      nextRoll(s, p, 7);
      rollDiceForPlayer(s, p);
      assert.equal(p.inJail, true);
      assert.equal(p.position, JAIL_INDEX);
      assert.equal(p.jailTurns, i);
      assert.equal(p.cash, START_CASH);
    }
    assert.equal(mustPayJailRelease(p), true);
    s.turnPhase = "roll";
    assert.equal(payJailRelease(s, p).ok, true);
    assert.equal(p.inJail, false);
    assert.equal(p.cash, START_CASH - JAIL_RELEASE_FEE);
    assert.equal(s.turnPhase, "roll");
  });
  test("bail can be paid early, but not without the cash or outside the roll phase", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX;
    p.inJail = true;
    s.turnPhase = "end_turn";
    assert.equal(payJailRelease(s, p).ok, false);
    s.turnPhase = "roll";
    p.cash = JAIL_RELEASE_FEE - 1;
    assert.equal(payJailRelease(s, p).ok, false);
    assert.equal(p.inJail, true);
    p.cash = JAIL_RELEASE_FEE;
    assert.equal(payJailRelease(s, p).ok, true);
    assert.equal(p.cash, 0);
  });
  test("a double frees a prisoner for free", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX;
    p.inJail = true;
    nextRoll(s, p, 2);
    rollDiceForPlayer(s, p);
    assert.equal(p.inJail, false);
    assert.equal(p.jailTurns, 0);
  });
  test("stopping on the jail tile charges the visit fee", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX - 5;
    nextRoll(s, p, 5);
    rollDiceForPlayer(s, p);
    assert.equal(p.position, JAIL_INDEX);
    assert.equal(p.cash, START_CASH - JAIL_VISIT_FEE);
  });
  test("\u201CGo to jail\u201D sends the player to jail", () => {
    const s = game();
    const p = s.players[0];
    const goToJail = s.board.find((t) => t.type === "go_to_jail");
    if (!goToJail) return;
    p.position = (goToJail.index - 5 + BOARD_SIZE) % BOARD_SIZE;
    nextRoll(s, p, 5);
    rollDiceForPlayer(s, p);
    assert.equal(p.position, JAIL_INDEX);
    assert.equal(p.inJail, true);
  });
});
describe("bankruptcy and the end of the game", () => {
  test("assets go back to the bank and the last player standing wins", () => {
    const s = game();
    const [a, b] = s.players;
    const group = streetGroup(s);
    give(s, a, group);
    s.board[group[0].index].houses = 2;
    s.board[group[1].index].isMortgaged = true;
    declarePlayerBankruptcy(s, a);
    assert.equal(a.isBankrupt, true);
    assert.equal(a.cash, 0);
    for (const t of group) {
      assert.equal(s.board[t.index].ownerPlayerId, null);
      assert.equal(s.board[t.index].houses, 0);
      assert.equal(s.board[t.index].isMortgaged, false);
    }
    assert.equal(s.winnerGamePlayerId, b.id);
    assert.equal(s.turnPhase, "finished");
  });
  test("net worth counts cash, streets, branches and debt", () => {
    const s = game();
    const p = s.players[0];
    const [x, y] = streetGroup(s);
    give(s, p, [x, y]);
    s.board[x.index].houses = 1;
    s.board[y.index].isMortgaged = true;
    p.debt = 1e5;
    assert.equal(
      calculateNetWorth(s, p),
      START_CASH + x.price + x.houseCost + Math.floor(y.price * 0.5) - 1e5
    );
  });
});
describe("turn order", () => {
  test("passes the turn in order, skipping bankrupt players", () => {
    const s = game([player(1), player(2), player(3)]);
    s.players[1].isBankrupt = true;
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 3);
    assert.equal(s.turnNumber, 2);
    assert.equal(s.turnPhase, "roll");
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 1);
  });
  test("a player on \u201CSkip\u201D misses exactly one turn", () => {
    const s = game([player(1), player(2), player(3)]);
    s.players[1].skipNextTurn = true;
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 3);
    assert.equal(s.players[1].skipNextTurn, false);
    advanceTurn(s);
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 2);
  });
  test("bots wait their turn and move one at a time", () => {
    const s = game([player(1), player(2, { isBot: true }), player(3, { isBot: true })]);
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 2);
    assert.equal(isBotTurnPending(s), true, "the bot has not moved yet");
    const due = botTurnDueAt(s);
    assert.equal(due, Date.parse(s.turnStartedAt) + BOT_TURN_DELAY_MS);
    runPendingBotTurn(s, CREDIT_LIMIT);
    assert.equal(s.currentTurnGamePlayerId, 3, "exactly one bot moved");
    assert.equal(isBotTurnPending(s), true);
    runPendingBotTurn(s, CREDIT_LIMIT);
    assert.equal(s.currentTurnGamePlayerId, 1);
    assert.equal(isBotTurnPending(s), false, "a human's turn is never played by the server");
    runPendingBotTurn(s, CREDIT_LIMIT);
    assert.equal(s.currentTurnGamePlayerId, 1);
  });
});
describe("turn timer", () => {
  test("the deadline is the room's timer counted from the start of the turn", () => {
    const s = game();
    s.turnStartedAt = (/* @__PURE__ */ new Date(1e6)).toISOString();
    assert.equal(turnDeadlineAt(s, 120), 1e6 + 12e4);
    s.turnPhase = "action";
    assert.equal(turnDeadlineAt(s, 120), 1e6 + 12e4, "deciding what to do still counts");
    assert.equal(turnDeadlineAt(s, 1), 1e6 + MIN_TURN_TIMER_SEC * 1e3, "never shorter than the minimum");
  });
  test("a new turn restarts the clock", () => {
    const s = game();
    s.turnStartedAt = (/* @__PURE__ */ new Date(1e6)).toISOString();
    advanceTurn(s);
    const deadline = turnDeadlineAt(s, 60);
    assert.ok(deadline >= Date.now() + 59e3);
  });
  test("no deadline for bots, auctions or a finished game", () => {
    const s = game([player(1, { isBot: true }), player(2)]);
    assert.equal(turnDeadlineAt(s, 60), null, "bots are played by the server");
    s.currentTurnGamePlayerId = 2;
    s.turnPhase = "auction";
    assert.equal(turnDeadlineAt(s, 60), null, "the auction has its own clock");
    s.turnPhase = "end_turn";
    assert.equal(turnDeadlineAt(s, 60), null, "the turn is already over");
    s.turnPhase = "finished";
    assert.equal(turnDeadlineAt(s, 60), null);
  });
  test("running out of time knocks the player out and passes the turn", () => {
    const s = game([player(1), player(2), player(3)]);
    const [late, b] = s.players;
    const street = streetGroup(s)[0];
    give(s, late, [street]);
    s.turnPhase = "event_card_choice";
    s.pendingEventCardChoice = { playerId: late.id, cardKeys: ["a", "b"] };
    eliminateForTimeout(s);
    assert.equal(late.isBankrupt, true);
    assert.equal(late.cash, 0);
    assert.equal(s.board[street.index].ownerPlayerId, null, "their streets go back to the bank");
    assert.equal(s.pendingEventCardChoice, void 0);
    assert.equal(s.currentTurnGamePlayerId, b.id);
    assert.equal(s.turnPhase, "roll");
    assert.equal(s.winnerGamePlayerId, null);
  });
  test("when only one player is left after a timeout, they win", () => {
    const s = game();
    eliminateForTimeout(s);
    assert.equal(s.turnPhase, "finished");
    assert.equal(s.winnerGamePlayerId, s.players[1].id);
  });
});
describe("admin removes a player from a match", () => {
  test("someone else's turn carries on untouched", () => {
    const s = game([player(1), player(2), player(3)]);
    const [current, , gone] = s.players;
    const street = streetGroup(s)[0];
    give(s, gone, [street]);
    s.turnPhase = "action";
    s.pendingTrades.push({ id: 1, fromGamePlayerId: current.id, fromUsername: "P1", toGamePlayerId: gone.id, toUsername: "P3", offerCash: 10, offerTileIndices: [], requestCash: 0, requestTileIndices: [], status: "pending" });
    assert.equal(removePlayerFromMatch(s, gone.id, "removed"), true);
    assert.equal(gone.isBankrupt, true);
    assert.equal(s.board[street.index].ownerPlayerId, null, "assets go back to the bank");
    assert.equal(s.currentTurnGamePlayerId, current.id);
    assert.equal(s.turnPhase, "action", "the current player's phase is kept");
    assert.equal(s.pendingTrades[0].status, "declined", "their trades are cancelled");
  });
  test("removing the current player passes the turn on", () => {
    const s = game([player(1), player(2), player(3)]);
    const [current, next] = s.players;
    s.turnPhase = "auction";
    s.activeAuction = { tileIndex: 1, tileKey: "x", currentBid: 10, highestBidderId: next.id, highestBidderName: "P2", minIncrement: 1, endsAt: (/* @__PURE__ */ new Date()).toISOString() };
    removePlayerFromMatch(s, current.id, "removed");
    assert.equal(s.currentTurnGamePlayerId, next.id);
    assert.equal(s.turnPhase, "roll");
    assert.equal(s.activeAuction, null);
  });
  test("their bid is withdrawn from someone else's auction", () => {
    const s = game([player(1), player(2), player(3)]);
    const bidder = s.players[2];
    s.turnPhase = "auction";
    s.activeAuction = { tileIndex: 1, tileKey: "x", currentBid: 10, highestBidderId: bidder.id, highestBidderName: "P3", minIncrement: 1, endsAt: (/* @__PURE__ */ new Date()).toISOString() };
    removePlayerFromMatch(s, bidder.id, "removed");
    assert.equal(s.turnPhase, "auction");
    assert.equal(s.activeAuction?.highestBidderId, null);
  });
  test("the last player left wins; removing twice does nothing", () => {
    const s = game();
    assert.equal(removePlayerFromMatch(s, 2, "removed"), true);
    assert.equal(s.turnPhase, "finished");
    assert.equal(s.winnerGamePlayerId, 1);
    assert.equal(removePlayerFromMatch(s, 2, "removed"), false);
  });
});
describe("temple blessing and curse", () => {
  const later = () => new Date(Date.now() + 36e5).toISOString();
  test("blessing adds 15%, curse takes 15%, nothing otherwise", () => {
    assert.equal(templePayout(player(1, { templeEffect: { kind: "blessing", until: later() } }), 2e5).amount, 23e4);
    assert.equal(templePayout(player(1, { templeEffect: { kind: "curse", until: later() } }), 2e5).amount, 17e4);
    assert.equal(templePayout(player(1), 2e5).amount, 2e5);
  });
  test("an expired effect and bots are not affected", () => {
    const past = new Date(Date.now() - 1e3).toISOString();
    assert.equal(templePayout(player(1, { templeEffect: { kind: "blessing", until: past } }), 1e3).amount, 1e3);
    assert.equal(templePayout(player(1, { isBot: true, templeEffect: { kind: "curse", until: later() } }), 1e3).amount, 1e3);
  });
  test("a blessed player's casino win is 15% bigger", () => {
    const s = game([player(1, { position: 21, templeEffect: { kind: "blessing", until: later() } }), player(2)]);
    s.turnPhase = "action";
    const gp = s.players[0];
    const before = gp.cash;
    const random = Math.random;
    Math.random = () => 0;
    try {
      assert.equal(placeCasinoBet(s, gp, "red", 100).ok, true);
    } finally {
      Math.random = random;
    }
    assert.equal(gp.cash, before - 100 + 230);
  });
});
describe("long bot games keep the rules intact", () => {
  let realRandom;
  beforeEach(() => {
    realRandom = Math.random;
  });
  afterEach(() => {
    Math.random = realRandom;
  });
  for (const seed of [1, 7, 42, 1234, 99991]) {
    test(`seed ${seed}: 600 bot turns`, (t) => {
      let x = seed;
      Math.random = () => {
        x = (x * 1103515245 + 12345) % 2147483648;
        return x / 2147483648;
      };
      const s = game([1, 2, 3, 4].map((id) => player(id, { isBot: true })));
      s.currentTurnGamePlayerId = 1;
      const isOver = () => s.turnPhase === "finished";
      let played = 0;
      for (let i = 0; i < 600 && !isOver(); i++) {
        played++;
        const before = s.turnNumber;
        runPendingBotTurn(s, CREDIT_LIMIT);
        const ids = new Set(s.players.map((p) => p.id));
        for (const p of s.players) {
          assert.ok(Number.isSafeInteger(p.cash) && p.cash >= 0, `turn ${i}: ${p.username} cash ${p.cash}`);
          assert.ok(p.debt >= 0 && p.debt <= CREDIT_LIMIT, `turn ${i}: ${p.username} debt ${p.debt}`);
          assert.ok(p.position >= 0 && p.position < BOARD_SIZE);
        }
        for (const t2 of s.board) {
          assert.ok(t2.ownerPlayerId === null || ids.has(t2.ownerPlayerId));
          if (t2.ownerPlayerId !== null) {
            assert.equal(s.players.find((p) => p.id === t2.ownerPlayerId).isBankrupt, false, `turn ${i}: bankrupt owner`);
          }
          assert.ok(t2.houses >= 0 && t2.houses <= 5);
          if (t2.houses > 0) assert.equal(t2.isMortgaged, false);
        }
        assert.ok((s.jackpotPool ?? 0) >= 0);
        if (!isOver()) {
          assert.ok(s.turnNumber > before, `turn ${i}: the game moved on`);
          const current = s.players.find((p) => p.id === s.currentTurnGamePlayerId);
          assert.ok(current && !current.isBankrupt, `turn ${i}: current player is alive`);
        } else {
          const alive = s.players.filter((p) => !p.isBankrupt);
          assert.equal(alive.length, 1);
          assert.equal(s.winnerGamePlayerId, alive[0].id);
        }
      }
      assert.ok(played >= 100, `only ${played} turns were played`);
      const owned = s.board.filter((t2) => t2.ownerPlayerId !== null).length;
      const built = s.board.reduce((n, t2) => n + t2.houses, 0);
      t.diagnostic(`${played} turns, ${owned} tiles owned, ${built} branches, ${isOver() ? "finished" : "still running"}`);
    });
  }
});
describe("tournament bots", () => {
  let realRandom;
  beforeEach(() => {
    realRandom = Math.random;
  });
  afterEach(() => {
    Math.random = realRandom;
  });
  test("strong bots beat ordinary bots and keep the rules", (t) => {
    let strongWins = 0;
    let games = 0;
    for (let seed = 1; seed <= 80; seed++) {
      let x = seed * 7919;
      Math.random = () => {
        x = (x * 1103515245 + 12345) % 2147483648;
        return x / 2147483648;
      };
      const strongFirst = seed % 2 === 0;
      const s = game([1, 2, 3, 4].map((id) => player(id, { isBot: true, ...id % 2 === 0 === strongFirst ? { botLevel: "strong" } : {} })));
      for (let i = 0; i < 1500 && s.turnPhase !== "finished"; i++) {
        runPendingBotTurn(s, CREDIT_LIMIT);
        for (const p of s.players) {
          assert.ok(Number.isSafeInteger(p.cash) && p.cash >= 0, `seed ${seed} turn ${i}: cash ${p.cash}`);
          assert.ok(p.debt >= 0 && p.debt <= CREDIT_LIMIT, `seed ${seed} turn ${i}: debt ${p.debt}`);
        }
      }
      const leader = [...s.players].sort((a, b) => (s.winnerGamePlayerId === b.id ? 1 : 0) - (s.winnerGamePlayerId === a.id ? 1 : 0) || (b.isBankrupt ? 0 : calculateNetWorth(s, b)) - (a.isBankrupt ? 0 : calculateNetWorth(s, a)))[0];
      games++;
      if (leader.botLevel === "strong") strongWins++;
    }
    t.diagnostic(`strong bots came first in ${strongWins} of ${games} games`);
    assert.ok(strongWins / games > 0.6, `strong bots won only ${strongWins}/${games}`);
  });
  test("a tile that completes a set is worth more to a strong bot", () => {
    const s = game([player(1, { isBot: true, botLevel: "strong" }), player(2)]);
    const [a, b] = streetGroup(s);
    give(s, s.players[0], [a]);
    assert.ok(strongBotTileValue(s, s.players[0], b) > b.price);
  });
});
describe("round limit (quick games)", () => {
  test("rounds count at the first seat and the richest player wins after the last one", () => {
    const s = game([player(1), player(2, { cash: 3e6 }), player(3)]);
    s.rules = { startBonus: 2e5, jackpotShare: 0.1, roundLimit: 2 };
    s.roundNumber = 1;
    advanceTurn(s);
    advanceTurn(s);
    assert.equal(s.roundNumber, 1);
    advanceTurn(s);
    assert.equal(s.roundNumber, 2);
    assert.equal(s.currentTurnGamePlayerId, 1);
    advanceTurn(s);
    advanceTurn(s);
    assert.notEqual(s.turnPhase, "finished");
    advanceTurn(s);
    assert.equal(s.turnPhase, "finished");
    assert.equal(s.winnerGamePlayerId, 2);
    assert.equal(s.roundNumber, 2);
  });
  test("rooms without a round counter play on", () => {
    const s = game();
    s.rules = { startBonus: 2e5, jackpotShare: 0.1, roundLimit: 1 };
    for (let i = 0; i < 6; i++) advanceTurn(s);
    assert.notEqual(s.turnPhase, "finished");
  });
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vc3JjL2xpYi9tb25vcG9seS1lbmdpbmUudGVzdC50cyIsICIuLi8uLi9zcmMvbGliL21vbm9wb2x5LWVuZ2luZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiaW1wb3J0IHsgdGVzdCwgZGVzY3JpYmUsIGJlZm9yZUVhY2gsIGFmdGVyRWFjaCB9IGZyb20gXCJub2RlOnRlc3RcIjtcclxuaW1wb3J0IGFzc2VydCBmcm9tIFwibm9kZTphc3NlcnQvc3RyaWN0XCI7XHJcbmltcG9ydCB0eXBlIHsgU3RvcmVkR2FtZVBsYXllciwgU3RvcmVkUm9vbVN0YXRlLCBTdG9yZWRCb2FyZFRpbGUgfSBmcm9tIFwiQHdvcmtzcGFjZS9kYlwiO1xyXG5pbXBvcnQge1xyXG4gIEJPQVJEX1NJWkUsXHJcbiAgSkFJTF9WSVNJVF9GRUUsXHJcbiAgSkFJTF9SRUxFQVNFX0ZFRSxcclxuICBKQUlMX0ZSRUVfVFJJRVMsXHJcbiAgbXVzdFBheUphaWxSZWxlYXNlLFxyXG4gIHBheUphaWxSZWxlYXNlLFxyXG4gIGFkdmFuY2VUdXJuLFxyXG4gIGJvdFR1cm5EdWVBdCxcclxuICBidWlsZEhvdXNlT25UaWxlLFxyXG4gIGJ1eUN1cnJlbnRUaWxlLFxyXG4gIGNhbGN1bGF0ZU5ldFdvcnRoLFxyXG4gIGNhbGN1bGF0ZVJlbnQsXHJcbiAgY2FuRGVjbGFyZUJhbmtydXB0Y3lGb3JDaGFyZ2UsXHJcbiAgY3JlYXRlSW5pdGlhbEJvYXJkLFxyXG4gIGRlY2xhcmVQbGF5ZXJCYW5rcnVwdGN5LFxyXG4gIGdldFBlbmRpbmdMYW5kaW5nQ2hhcmdlLFxyXG4gIGlzQm90VHVyblBlbmRpbmcsXHJcbiAgb3duc0Z1bGxDb2xvckdyb3VwLFxyXG4gIHBheUxhbmRpbmdDaGFyZ2UsXHJcbiAgcGxhY2VCaWQsXHJcbiAgcGxhY2VDYXNpbm9CZXQsXHJcbiAgc3Ryb25nQm90VGlsZVZhbHVlLFxyXG4gIHRlbXBsZVBheW91dCxcclxuICBwcm9wb3NlVHJhZGUsXHJcbiAgcmVwYXlMb2FuLFxyXG4gIHJlc29sdmVBY3RpdmVBdWN0aW9uLFxyXG4gIHJlc3BvbmRUcmFkZSxcclxuICByb2xsRGljZUZvclBsYXllcixcclxuICBydW5QZW5kaW5nQm90VHVybixcclxuICBzdGFydEF1Y3Rpb24sXHJcbiAgdGFrZUxvYW4sXHJcbiAgdG9nZ2xlTW9ydGdhZ2VUaWxlLFxyXG4gIEJPVF9UVVJOX0RFTEFZX01TLFxyXG4gIE1JTl9UVVJOX1RJTUVSX1NFQyxcclxuICBlbGltaW5hdGVGb3JUaW1lb3V0LFxyXG4gIHJlbW92ZVBsYXllckZyb21NYXRjaCxcclxuICB0dXJuRGVhZGxpbmVBdCxcclxufSBmcm9tIFwiLi9tb25vcG9seS1lbmdpbmVcIjtcclxuXHJcbmNvbnN0IFNUQVJUX0NBU0ggPSAyXzAwMF8wMDA7XHJcbmNvbnN0IENSRURJVF9MSU1JVCA9IDFfMDAwXzAwMDtcclxuY29uc3QgSkFJTF9JTkRFWCA9IDEzO1xyXG5cclxuZnVuY3Rpb24gcGxheWVyKGlkOiBudW1iZXIsIG92ZXJyaWRlczogUGFydGlhbDxTdG9yZWRHYW1lUGxheWVyPiA9IHt9KTogU3RvcmVkR2FtZVBsYXllciB7XHJcbiAgcmV0dXJuIHtcclxuICAgIGlkLFxyXG4gICAgcGxheWVySWQ6IG92ZXJyaWRlcy5pc0JvdCA/IG51bGwgOiAxMDAgKyBpZCxcclxuICAgIHVzZXJuYW1lOiBgUCR7aWR9YCxcclxuICAgIGlzQm90OiBmYWxzZSxcclxuICAgIGNvbG9yOiBcIiNmZmZcIixcclxuICAgIHBvc2l0aW9uOiAwLFxyXG4gICAgY2FzaDogU1RBUlRfQ0FTSCxcclxuICAgIGRlYnQ6IDAsXHJcbiAgICBsb2FuSW50ZXJlc3REdWU6IDAsXHJcbiAgICBpbkphaWw6IGZhbHNlLFxyXG4gICAgamFpbFR1cm5zOiAwLFxyXG4gICAgaXNCYW5rcnVwdDogZmFsc2UsXHJcbiAgICBpc1ZpcDogZmFsc2UsXHJcbiAgICBhY3RpdmVUaXRsZTogXCJcIixcclxuICAgIHRva2VuU2tpbjogXCJjbGFzc2ljXCIsXHJcbiAgICBkaWNlU2tpbjogXCJjbGFzc2ljXCIsXHJcbiAgICAuLi5vdmVycmlkZXMsXHJcbiAgfTtcclxufVxyXG5cclxuZnVuY3Rpb24gZ2FtZShwbGF5ZXJzOiBTdG9yZWRHYW1lUGxheWVyW10gPSBbcGxheWVyKDEpLCBwbGF5ZXIoMildKTogU3RvcmVkUm9vbVN0YXRlIHtcclxuICByZXR1cm4ge1xyXG4gICAgcGxheWVycyxcclxuICAgIGJvYXJkOiBjcmVhdGVJbml0aWFsQm9hcmQoKSxcclxuICAgIGphY2twb3RQb29sOiAwLFxyXG4gICAgY3VycmVudFR1cm5HYW1lUGxheWVySWQ6IHBsYXllcnNbMF0uaWQsXHJcbiAgICB0dXJuUGhhc2U6IFwicm9sbFwiLFxyXG4gICAgbGFzdERpY2U6IFsxLCAyXSxcclxuICAgIHR1cm5OdW1iZXI6IDEsXHJcbiAgICB0dXJuU3RhcnRlZEF0OiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCksXHJcbiAgICB3aW5uZXJHYW1lUGxheWVySWQ6IG51bGwsXHJcbiAgICBhY3RpdmVBdWN0aW9uOiBudWxsLFxyXG4gICAgcGVuZGluZ1RyYWRlczogW10sXHJcbiAgICByZWNlbnRFdmVudHM6IFtdLFxyXG4gICAgbmV4dExvZ0lkOiAxLFxyXG4gICAgbmV4dFRyYWRlSWQ6IDEsXHJcbiAgfTtcclxufVxyXG5cclxuLyoqIEEgY29sb3VyIGdyb3VwIHdpdGggYXQgbGVhc3QgdHdvIHN0cmVldHMsIGNoZWFwZXN0IGZpcnN0LiAqL1xyXG5mdW5jdGlvbiBzdHJlZXRHcm91cChzdGF0ZTogU3RvcmVkUm9vbVN0YXRlKTogU3RvcmVkQm9hcmRUaWxlW10ge1xyXG4gIGNvbnN0IGdyb3VwcyA9IG5ldyBNYXA8c3RyaW5nLCBTdG9yZWRCb2FyZFRpbGVbXT4oKTtcclxuICBmb3IgKGNvbnN0IHQgb2Ygc3RhdGUuYm9hcmQpIHtcclxuICAgIGlmICh0LnR5cGUgIT09IFwicHJvcGVydHlcIikgY29udGludWU7XHJcbiAgICBncm91cHMuc2V0KHQuY29sb3JHcm91cCwgWy4uLihncm91cHMuZ2V0KHQuY29sb3JHcm91cCkgPz8gW10pLCB0XSk7XHJcbiAgfVxyXG4gIGNvbnN0IGdyb3VwID0gWy4uLmdyb3Vwcy52YWx1ZXMoKV0uZmlsdGVyKChnKSA9PiBnLmxlbmd0aCA+PSAyICYmIG93bnNGdWxsQ29sb3JHcm91cENhbmRpZGF0ZShnKSkuc29ydCgoYSwgYikgPT4gYVswXS5wcmljZSAtIGJbMF0ucHJpY2UpWzBdO1xyXG4gIGFzc2VydC5vayhncm91cCwgXCJib2FyZCBoYXMgYSBidWlsZGFibGUgY29sb3VyIGdyb3VwXCIpO1xyXG4gIHJldHVybiBncm91cDtcclxufVxyXG5mdW5jdGlvbiBvd25zRnVsbENvbG9yR3JvdXBDYW5kaWRhdGUoZzogU3RvcmVkQm9hcmRUaWxlW10pIHtcclxuICByZXR1cm4gIVtcInNwZWNpYWxcIiwgXCJndWlsZFwiLCBcInJhaWxyb2FkXCIsIFwidXRpbGl0eVwiXS5pbmNsdWRlcyhnWzBdLmNvbG9yR3JvdXApO1xyXG59XHJcblxyXG5mdW5jdGlvbiBnaXZlKHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsIG93bmVyOiBTdG9yZWRHYW1lUGxheWVyLCB0aWxlczogU3RvcmVkQm9hcmRUaWxlW10pIHtcclxuICBmb3IgKGNvbnN0IHQgb2YgdGlsZXMpIHN0YXRlLmJvYXJkW3QuaW5kZXhdLm93bmVyUGxheWVySWQgPSBvd25lci5pZDtcclxufVxyXG5cclxuLyoqIFN1bSBvZiBhbGwgbW9uZXkgaW4gdGhlIGdhbWUgKGNhc2gsIG1pbnVzIGRlYnQgdGhlIGJhbmsgaXMgb3dlZCwgcGx1cyB0aGUgamFja3BvdCBwb29sKS4gKi9cclxuZnVuY3Rpb24gdG90YWxDYXNoKHN0YXRlOiBTdG9yZWRSb29tU3RhdGUpIHtcclxuICByZXR1cm4gc3RhdGUucGxheWVycy5yZWR1Y2UoKHMsIHApID0+IHMgKyBwLmNhc2gsIDApICsgKHN0YXRlLmphY2twb3RQb29sID8/IDApO1xyXG59XHJcblxyXG4vKiogTWFrZXMgdGhlIG5leHQgcm9sbCBsYW5kIGV4YWN0bHkgYHRvdGFsYCAoYW4gb2RkIHRvdGFsIGlzIG5ldmVyIGEgZG91YmxlKS4gKi9cclxuZnVuY3Rpb24gbmV4dFJvbGwoc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSwgZ3A6IFN0b3JlZEdhbWVQbGF5ZXIsIHRvdGFsOiBudW1iZXIpIHtcclxuICBzdGF0ZS5uZXh0Um9sbE92ZXJyaWRlID0geyBnYW1lUGxheWVySWQ6IGdwLmlkLCB0b3RhbCB9O1xyXG59XHJcblxyXG5kZXNjcmliZShcImJvYXJkXCIsICgpID0+IHtcclxuICB0ZXN0KFwiaGFzIGV2ZXJ5IHRpbGUgYXQgaXRzIG93biBpbmRleCBhbmQgdW5pcXVlIGtleXNcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgYm9hcmQgPSBjcmVhdGVJbml0aWFsQm9hcmQoKTtcclxuICAgIGFzc2VydC5lcXVhbChib2FyZC5sZW5ndGgsIEJPQVJEX1NJWkUpO1xyXG4gICAgYm9hcmQuZm9yRWFjaCgodCwgaSkgPT4gYXNzZXJ0LmVxdWFsKHQuaW5kZXgsIGkpKTtcclxuICAgIGFzc2VydC5lcXVhbChuZXcgU2V0KGJvYXJkLm1hcCgodCkgPT4gdC5rZXkpKS5zaXplLCBib2FyZC5sZW5ndGgpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJvYXJkWzBdLnR5cGUsIFwiZ29cIik7XHJcbiAgICBhc3NlcnQuZXF1YWwoYm9hcmRbSkFJTF9JTkRFWF0udHlwZSwgXCJqYWlsXCIpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwic3RhcnRzIHdpdGggbm90aGluZyBvd25lZCwgYnVpbHQgb3IgbW9ydGdhZ2VkXCIsICgpID0+IHtcclxuICAgIGZvciAoY29uc3QgdCBvZiBjcmVhdGVJbml0aWFsQm9hcmQoKSkge1xyXG4gICAgICBhc3NlcnQuZXF1YWwodC5vd25lclBsYXllcklkLCBudWxsKTtcclxuICAgICAgYXNzZXJ0LmVxdWFsKHQuaG91c2VzLCAwKTtcclxuICAgICAgYXNzZXJ0LmVxdWFsKHQuaXNNb3J0Z2FnZWQsIGZhbHNlKTtcclxuICAgIH1cclxuICB9KTtcclxufSk7XHJcblxyXG5kZXNjcmliZShcInJlbnRcIiwgKCkgPT4ge1xyXG4gIHRlc3QoXCJiYXNlIHJlbnQsIGRvdWJsZSBmb3IgYSBmdWxsIGdyb3VwLCBsYWRkZXIgd2l0aCBicmFuY2hlc1wiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgW2EsIGJdID0gW3MucGxheWVyc1swXSwgcy5wbGF5ZXJzWzFdXTtcclxuICAgIGNvbnN0IGdyb3VwID0gc3RyZWV0R3JvdXAocyk7XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzLmJvYXJkW2dyb3VwWzBdLmluZGV4XTtcclxuICAgIGdpdmUocywgYSwgW2dyb3VwWzBdXSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoY2FsY3VsYXRlUmVudChzLmJvYXJkLCBzdHJlZXQsIDcpLCBzdHJlZXQuYmFzZVJlbnQpO1xyXG5cclxuICAgIGdpdmUocywgYSwgZ3JvdXApO1xyXG4gICAgYXNzZXJ0Lm9rKG93bnNGdWxsQ29sb3JHcm91cChzLmJvYXJkLCBhLmlkLCBzdHJlZXQuY29sb3JHcm91cCkpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGNhbGN1bGF0ZVJlbnQocy5ib2FyZCwgc3RyZWV0LCA3KSwgc3RyZWV0LmJhc2VSZW50ICogMik7XHJcblxyXG4gICAgY29uc3QgbGFkZGVyID0gWzUsIDE1LCA0NSwgOTAsIDEzNV07XHJcbiAgICBmb3IgKGxldCBsZXZlbCA9IDE7IGxldmVsIDw9IDU7IGxldmVsKyspIHtcclxuICAgICAgc3RyZWV0LmhvdXNlcyA9IGxldmVsO1xyXG4gICAgICBhc3NlcnQuZXF1YWwoY2FsY3VsYXRlUmVudChzLmJvYXJkLCBzdHJlZXQsIDcpLCBzdHJlZXQuYmFzZVJlbnQgKiBsYWRkZXJbbGV2ZWwgLSAxXSk7XHJcbiAgICB9XHJcbiAgICBhc3NlcnQubm90RXF1YWwoYi5pZCwgYS5pZCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJubyByZW50IG9uIGEgbW9ydGdhZ2VkIHRpbGUsIGFuZCBtb3J0Z2FnaW5nIGJyZWFrcyB0aGUgZ3JvdXAgYm9udXNcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IGEgPSBzLnBsYXllcnNbMF07XHJcbiAgICBjb25zdCBncm91cCA9IHN0cmVldEdyb3VwKHMpO1xyXG4gICAgZ2l2ZShzLCBhLCBncm91cCk7XHJcbiAgICBzLmJvYXJkW2dyb3VwWzFdLmluZGV4XS5pc01vcnRnYWdlZCA9IHRydWU7XHJcbiAgICBhc3NlcnQuZXF1YWwoY2FsY3VsYXRlUmVudChzLmJvYXJkLCBzLmJvYXJkW2dyb3VwWzFdLmluZGV4XSwgNyksIDApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGNhbGN1bGF0ZVJlbnQocy5ib2FyZCwgcy5ib2FyZFtncm91cFswXS5pbmRleF0sIDcpLCBncm91cFswXS5iYXNlUmVudCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJyYWlscm9hZCByZW50IGRvdWJsZXMgd2l0aCBlYWNoIG9uZSBvd25lZFwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3Qgcm9hZHMgPSBzLmJvYXJkLmZpbHRlcigodCkgPT4gdC50eXBlID09PSBcInJhaWxyb2FkXCIpO1xyXG4gICAgaWYgKHJvYWRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuOyAvLyB0aGlzIGJvYXJkIGhhcyBubyByYWlscm9hZHNcclxuICAgIGdpdmUocywgcy5wbGF5ZXJzWzBdLCByb2Fkcyk7XHJcbiAgICBhc3NlcnQuZXF1YWwoY2FsY3VsYXRlUmVudChzLmJvYXJkLCByb2Fkc1swXSwgNyksIDI1MDAwICogMiAqKiAocm9hZHMubGVuZ3RoIC0gMSkpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwibGFuZGluZyBvbiBzb21lb25lJ3Mgc3RyZWV0IGFza3MgZm9yIHJlbnQgYW5kIHBheWluZyBtb3ZlcyBleGFjdGx5IHRoYXQgbW9uZXlcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IFtvd25lciwgdmlzaXRvcl0gPSBzLnBsYXllcnM7XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIGdpdmUocywgb3duZXIsIFtzdHJlZXRdKTtcclxuICAgIHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQgPSB2aXNpdG9yLmlkO1xyXG4gICAgdmlzaXRvci5wb3NpdGlvbiA9IHN0cmVldC5pbmRleCAtIDM7XHJcbiAgICBuZXh0Um9sbChzLCB2aXNpdG9yLCAzKTtcclxuICAgIGNvbnN0IGJlZm9yZSA9IHRvdGFsQ2FzaChzKTtcclxuICAgIHJvbGxEaWNlRm9yUGxheWVyKHMsIHZpc2l0b3IpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHZpc2l0b3IucG9zaXRpb24sIHN0cmVldC5pbmRleCk7XHJcbiAgICBjb25zdCBjaGFyZ2UgPSBnZXRQZW5kaW5nTGFuZGluZ0NoYXJnZShzLCB2aXNpdG9yKTtcclxuICAgIGFzc2VydC5kZWVwRXF1YWwoY2hhcmdlICYmIFtjaGFyZ2UudHlwZSwgY2hhcmdlLmFtb3VudF0sIFtcInJlbnRcIiwgc3RyZWV0LmJhc2VSZW50XSk7XHJcblxyXG4gICAgY29uc3QgdmlzaXRvckNhc2ggPSB2aXNpdG9yLmNhc2g7XHJcbiAgICBhc3NlcnQuZXF1YWwocGF5TGFuZGluZ0NoYXJnZShzLCB2aXNpdG9yKS5vaywgdHJ1ZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwodmlzaXRvci5jYXNoLCB2aXNpdG9yQ2FzaCAtIHN0cmVldC5iYXNlUmVudCk7XHJcbiAgICBhc3NlcnQuZXF1YWwodG90YWxDYXNoKHMpLCBiZWZvcmUsIFwicmVudCBvbmx5IG1vdmVzIG1vbmV5IGJldHdlZW4gcGxheWVycyBhbmQgdGhlIGphY2twb3RcIik7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwiZW5kX3R1cm5cIik7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJyZW50IHRoYXQgY2Fubm90IGJlIHBhaWQgY2hhbmdlcyBub3RoaW5nXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBbb3duZXIsIHZpc2l0b3JdID0gcy5wbGF5ZXJzO1xyXG4gICAgY29uc3Qgc3RyZWV0ID0gc3RyZWV0R3JvdXAocylbMF07XHJcbiAgICBnaXZlKHMsIG93bmVyLCBbc3RyZWV0XSk7XHJcbiAgICB2aXNpdG9yLnBvc2l0aW9uID0gc3RyZWV0LmluZGV4O1xyXG4gICAgdmlzaXRvci5jYXNoID0gc3RyZWV0LmJhc2VSZW50IC0gMTtcclxuICAgIHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQgPSB2aXNpdG9yLmlkO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcImFjdGlvblwiO1xyXG4gICAgY29uc3Qgb3duZXJDYXNoID0gb3duZXIuY2FzaDtcclxuICAgIGFzc2VydC5lcXVhbChwYXlMYW5kaW5nQ2hhcmdlKHMsIHZpc2l0b3IpLm9rLCBmYWxzZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwodmlzaXRvci5jYXNoLCBzdHJlZXQuYmFzZVJlbnQgLSAxKTtcclxuICAgIGFzc2VydC5lcXVhbChvd25lci5jYXNoLCBvd25lckNhc2gpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwiYmFua3J1cHRjeSBpcyBvZmZlcmVkIG9ubHkgd2hlbiBjYXNoLCBjcmVkaXQgYW5kIG1vcnRnYWdlcyBjYW5ub3QgY292ZXIgdGhlIGNoYXJnZVwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgcCA9IHMucGxheWVyc1swXTtcclxuICAgIHAuY2FzaCA9IDA7XHJcbiAgICBhc3NlcnQuZXF1YWwoY2FuRGVjbGFyZUJhbmtydXB0Y3lGb3JDaGFyZ2UocywgcCwgQ1JFRElUX0xJTUlULCBDUkVESVRfTElNSVQpLCBmYWxzZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoY2FuRGVjbGFyZUJhbmtydXB0Y3lGb3JDaGFyZ2UocywgcCwgQ1JFRElUX0xJTUlUICsgMSwgQ1JFRElUX0xJTUlUKSwgdHJ1ZSk7XHJcbiAgfSk7XHJcbn0pO1xyXG5cclxuZGVzY3JpYmUoXCJidXlpbmdcIiwgKCkgPT4ge1xyXG4gIHRlc3QoXCJidXlzIGEgZnJlZSBzdHJlZXQgZm9yIGl0cyBwcmljZVwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgcCA9IHMucGxheWVyc1swXTtcclxuICAgIGNvbnN0IHN0cmVldCA9IHN0cmVldEdyb3VwKHMpWzBdO1xyXG4gICAgcC5wb3NpdGlvbiA9IHN0cmVldC5pbmRleDtcclxuICAgIHMudHVyblBoYXNlID0gXCJhY3Rpb25cIjtcclxuICAgIHMubGFzdERpY2UgPSBbMSwgMl07XHJcbiAgICBhc3NlcnQuZXF1YWwoYnV5Q3VycmVudFRpbGUocywgcCkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbc3RyZWV0LmluZGV4XS5vd25lclBsYXllcklkLCBwLmlkKTtcclxuICAgIGFzc2VydC5lcXVhbChwLmNhc2gsIFNUQVJUX0NBU0ggLSBzdHJlZXQucHJpY2UpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMudHVyblBoYXNlLCBcImVuZF90dXJuXCIpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwiYSBkb3VibGUgbGV0cyB0aGUgYnV5ZXIgcm9sbCBhZ2FpblwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgcCA9IHMucGxheWVyc1swXTtcclxuICAgIHAucG9zaXRpb24gPSBzdHJlZXRHcm91cChzKVswXS5pbmRleDtcclxuICAgIHMubGFzdERpY2UgPSBbMywgM107XHJcbiAgICBidXlDdXJyZW50VGlsZShzLCBwKTtcclxuICAgIGFzc2VydC5lcXVhbChzLnR1cm5QaGFzZSwgXCJyb2xsXCIpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwiY2Fubm90IGJ1eSBhbiBvd25lZCB0aWxlLCBhIG5vbi1zdHJlZXQsIG9yIHdpdGhvdXQgdGhlIGNhc2hcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IFthLCBiXSA9IHMucGxheWVycztcclxuICAgIGNvbnN0IHN0cmVldCA9IHN0cmVldEdyb3VwKHMpWzBdO1xyXG4gICAgZ2l2ZShzLCBiLCBbc3RyZWV0XSk7XHJcbiAgICBhLnBvc2l0aW9uID0gc3RyZWV0LmluZGV4O1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJ1eUN1cnJlbnRUaWxlKHMsIGEpLm9rLCBmYWxzZSk7XHJcblxyXG4gICAgYS5wb3NpdGlvbiA9IDA7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnV5Q3VycmVudFRpbGUocywgYSkub2ssIGZhbHNlKTtcclxuXHJcbiAgICBjb25zdCBvdGhlciA9IHN0cmVldEdyb3VwKHMpWzFdO1xyXG4gICAgYS5wb3NpdGlvbiA9IG90aGVyLmluZGV4O1xyXG4gICAgYS5jYXNoID0gb3RoZXIucHJpY2UgLSAxO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJ1eUN1cnJlbnRUaWxlKHMsIGEpLm9rLCBmYWxzZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYS5jYXNoLCBvdGhlci5wcmljZSAtIDEpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbb3RoZXIuaW5kZXhdLm93bmVyUGxheWVySWQsIG51bGwpO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwiYnVpbGRpbmdcIiwgKCkgPT4ge1xyXG4gIGxldCBzOiBTdG9yZWRSb29tU3RhdGU7XHJcbiAgbGV0IHA6IFN0b3JlZEdhbWVQbGF5ZXI7XHJcbiAgbGV0IGdyb3VwOiBTdG9yZWRCb2FyZFRpbGVbXTtcclxuICBiZWZvcmVFYWNoKCgpID0+IHtcclxuICAgIHMgPSBnYW1lKCk7XHJcbiAgICBwID0gcy5wbGF5ZXJzWzBdO1xyXG4gICAgcC5jYXNoID0gNTBfMDAwXzAwMDtcclxuICAgIGdyb3VwID0gc3RyZWV0R3JvdXAocyk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJuZWVkcyB0aGUgd2hvbGUgY29sb3VyIGdyb3VwXCIsICgpID0+IHtcclxuICAgIGdpdmUocywgcCwgW2dyb3VwWzBdXSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnVpbGRIb3VzZU9uVGlsZShzLCBwLCBncm91cFswXS5pbmRleCkub2ssIGZhbHNlKTtcclxuICAgIGdpdmUocywgcCwgZ3JvdXApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJ1aWxkSG91c2VPblRpbGUocywgcCwgZ3JvdXBbMF0uaW5kZXgpLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmJvYXJkW2dyb3VwWzBdLmluZGV4XS5ob3VzZXMsIDEpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHAuY2FzaCwgNTBfMDAwXzAwMCAtIGdyb3VwWzBdLmhvdXNlQ29zdCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJvbmx5IG9uZSBicmFuY2ggcGVyIHR1cm4sIGFuZCBvbmx5IG9uIHlvdXIgb3duIHR1cm5cIiwgKCkgPT4ge1xyXG4gICAgZ2l2ZShzLCBwLCBncm91cCk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnVpbGRIb3VzZU9uVGlsZShzLCBwLCBncm91cFswXS5pbmRleCkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJ1aWxkSG91c2VPblRpbGUocywgcCwgZ3JvdXBbMV0uaW5kZXgpLm9rLCBmYWxzZSk7XHJcbiAgICBzLnR1cm5OdW1iZXIgKz0gMTtcclxuICAgIGFzc2VydC5lcXVhbChidWlsZEhvdXNlT25UaWxlKHMsIHAsIGdyb3VwWzFdLmluZGV4KS5vaywgdHJ1ZSk7XHJcbiAgICBzLnR1cm5OdW1iZXIgKz0gMTtcclxuICAgIHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQgPSBzLnBsYXllcnNbMV0uaWQ7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnVpbGRIb3VzZU9uVGlsZShzLCBwLCBncm91cFswXS5pbmRleCkub2ssIGZhbHNlKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImEgZG91YmxlIGdpdmVzIG9uZSBtb3JlIGJyYW5jaCBpbiB0aGUgc2FtZSB0dXJuXCIsICgpID0+IHtcclxuICAgIGdpdmUocywgcCwgZ3JvdXApO1xyXG4gICAgcC5wb3NpdGlvbiA9IDA7XHJcbiAgICBzLnR1cm5QaGFzZSA9IFwicm9sbFwiO1xyXG4gICAgbmV4dFJvbGwocywgcCwgMik7IC8vIDErMSwgYSBkb3VibGVcclxuICAgIHJvbGxEaWNlRm9yUGxheWVyKHMsIHApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJ1aWxkSG91c2VPblRpbGUocywgcCwgZ3JvdXBbMF0uaW5kZXgpLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChidWlsZEhvdXNlT25UaWxlKHMsIHAsIGdyb3VwWzFdLmluZGV4KS5vaywgZmFsc2UpO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcInJvbGxcIjtcclxuICAgIG5leHRSb2xsKHMsIHAsIDMpO1xyXG4gICAgcm9sbERpY2VGb3JQbGF5ZXIocywgcCk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnVpbGRIb3VzZU9uVGlsZShzLCBwLCBncm91cFsxXS5pbmRleCkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGJ1aWxkSG91c2VPblRpbGUocywgcCwgZ3JvdXBbMl0/LmluZGV4ID8/IGdyb3VwWzBdLmluZGV4KS5vaywgZmFsc2UpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwibXVzdCBidWlsZCBldmVubHkgYW5kIHN0b3BzIGF0IGxldmVsIDVcIiwgKCkgPT4ge1xyXG4gICAgZ2l2ZShzLCBwLCBncm91cCk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnVpbGRIb3VzZU9uVGlsZShzLCBwLCBncm91cFswXS5pbmRleCkub2ssIHRydWUpO1xyXG4gICAgcy50dXJuTnVtYmVyICs9IDE7XHJcbiAgICBhc3NlcnQuZXF1YWwoYnVpbGRIb3VzZU9uVGlsZShzLCBwLCBncm91cFswXS5pbmRleCkub2ssIGZhbHNlLCBcInVuZXZlbiBidWlsZCByZWZ1c2VkXCIpO1xyXG4gICAgZm9yIChjb25zdCB0IG9mIGdyb3VwKSBzLmJvYXJkW3QuaW5kZXhdLmhvdXNlcyA9IDU7XHJcbiAgICBzLnR1cm5OdW1iZXIgKz0gMTtcclxuICAgIGFzc2VydC5lcXVhbChidWlsZEhvdXNlT25UaWxlKHMsIHAsIGdyb3VwWzBdLmluZGV4KS5vaywgZmFsc2UpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwibm90IG9uIGEgbW9ydGdhZ2VkIHN0cmVldFwiLCAoKSA9PiB7XHJcbiAgICBnaXZlKHMsIHAsIGdyb3VwKTtcclxuICAgIHMuYm9hcmRbZ3JvdXBbMF0uaW5kZXhdLmlzTW9ydGdhZ2VkID0gdHJ1ZTtcclxuICAgIGFzc2VydC5lcXVhbChidWlsZEhvdXNlT25UaWxlKHMsIHAsIGdyb3VwWzBdLmluZGV4KS5vaywgZmFsc2UpO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwibW9ydGdhZ2VcIiwgKCkgPT4ge1xyXG4gIHRlc3QoXCJwYXlzIGhhbGYgdGhlIHByaWNlLCBidXlpbmcgYmFjayBjb3N0cyA1NSVcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IHAgPSBzLnBsYXllcnNbMF07XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIGdpdmUocywgcCwgW3N0cmVldF0pO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHRvZ2dsZU1vcnRnYWdlVGlsZShzLCBwLCBzdHJlZXQuaW5kZXgpLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChwLmNhc2gsIFNUQVJUX0NBU0ggKyBNYXRoLmZsb29yKHN0cmVldC5wcmljZSAqIDAuNSkpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHRvZ2dsZU1vcnRnYWdlVGlsZShzLCBwLCBzdHJlZXQuaW5kZXgpLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChwLmNhc2gsIFNUQVJUX0NBU0ggKyBNYXRoLmZsb29yKHN0cmVldC5wcmljZSAqIDAuNSkgLSBNYXRoLmNlaWwoc3RyZWV0LnByaWNlICogMC41NSkpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbc3RyZWV0LmluZGV4XS5pc01vcnRnYWdlZCwgZmFsc2UpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwibm90IHdpdGggYnJhbmNoZXMsIG5vdCBzb21lb25lIGVsc2UncywgYW5kIGJ1eS1iYWNrIG5lZWRzIHRoZSBjYXNoXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBbYSwgYl0gPSBzLnBsYXllcnM7XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIGdpdmUocywgYSwgW3N0cmVldF0pO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHRvZ2dsZU1vcnRnYWdlVGlsZShzLCBiLCBzdHJlZXQuaW5kZXgpLm9rLCBmYWxzZSk7XHJcbiAgICBzLmJvYXJkW3N0cmVldC5pbmRleF0uaG91c2VzID0gMTtcclxuICAgIGFzc2VydC5lcXVhbCh0b2dnbGVNb3J0Z2FnZVRpbGUocywgYSwgc3RyZWV0LmluZGV4KS5vaywgZmFsc2UpO1xyXG4gICAgcy5ib2FyZFtzdHJlZXQuaW5kZXhdLmhvdXNlcyA9IDA7XHJcbiAgICB0b2dnbGVNb3J0Z2FnZVRpbGUocywgYSwgc3RyZWV0LmluZGV4KTtcclxuICAgIGEuY2FzaCA9IDA7XHJcbiAgICBhc3NlcnQuZXF1YWwodG9nZ2xlTW9ydGdhZ2VUaWxlKHMsIGEsIHN0cmVldC5pbmRleCkub2ssIGZhbHNlKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmJvYXJkW3N0cmVldC5pbmRleF0uaXNNb3J0Z2FnZWQsIHRydWUsIFwic3RheXMgbW9ydGdhZ2VkIHdoZW4gYnV5LWJhY2sgZmFpbHNcIik7XHJcbiAgfSk7XHJcbn0pO1xyXG5cclxuZGVzY3JpYmUoXCJiYW5rIGxvYW5zXCIsICgpID0+IHtcclxuICB0ZXN0KFwicmVzcGVjdHMgdGhlIGNyZWRpdCBsaW1pdCBhbmQgcmVwYXlzXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBwID0gcy5wbGF5ZXJzWzBdO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHRha2VMb2FuKHMsIHAsIENSRURJVF9MSU1JVCwgQ1JFRElUX0xJTUlUKS5vaywgdHJ1ZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwodGFrZUxvYW4ocywgcCwgMSwgQ1JFRElUX0xJTUlUKS5vaywgZmFsc2UpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHAuZGVidCwgQ1JFRElUX0xJTUlUKTtcclxuICAgIGFzc2VydC5lcXVhbChyZXBheUxvYW4ocywgcCwgNDAwXzAwMCkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHAuZGVidCwgNjAwXzAwMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5jYXNoLCBTVEFSVF9DQVNIICsgQ1JFRElUX0xJTUlUIC0gNDAwXzAwMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmVwYXlMb2FuKHMsIHAsIDEwXzAwMF8wMDApLm9rLCB0cnVlLCBcInJlcGF5aW5nIG1vcmUgdGhhbiBvd2VkIHJlcGF5cyB0aGUgcmVzdFwiKTtcclxuICAgIGFzc2VydC5lcXVhbChwLmRlYnQsIDApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHJlcGF5TG9hbihzLCBwLCAxKS5vaywgZmFsc2UpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwicGFzc2luZyBTdGFydCBwYXlzIDIwMCAwMDAgYW5kIGNoYXJnZXMgMTAlIGludGVyZXN0IG9uIGRlYnRcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IHAgPSBzLnBsYXllcnNbMF07XHJcbiAgICBwLnBvc2l0aW9uID0gQk9BUkRfU0laRSAtIDI7XHJcbiAgICBwLmRlYnQgPSA1MDBfMDAwO1xyXG4gICAgbmV4dFJvbGwocywgcCwgMyk7XHJcbiAgICByb2xsRGljZUZvclBsYXllcihzLCBwKTtcclxuICAgIGFzc2VydC5lcXVhbChwLnBvc2l0aW9uLCAxKTtcclxuICAgIGFzc2VydC5lcXVhbChwLmNhc2gsIFNUQVJUX0NBU0ggKyAyMDBfMDAwIC0gNTBfMDAwKTtcclxuICB9KTtcclxufSk7XHJcblxyXG5kZXNjcmliZShcImF1Y3Rpb25cIiwgKCkgPT4ge1xyXG4gIHRlc3QoXCJoaWdoZXN0IGJpZCB3aW5zIHRoZSBzdHJlZXQgYW5kIHBheXMgZm9yIGl0XCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBbYSwgYl0gPSBzLnBsYXllcnM7XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIGFzc2VydC5lcXVhbChzdGFydEF1Y3Rpb24ocywgc3RyZWV0LmluZGV4KS5vaywgdHJ1ZSk7XHJcbiAgICBjb25zdCBzdGFydCA9IHMuYWN0aXZlQXVjdGlvbiEuY3VycmVudEJpZDtcclxuICAgIGFzc2VydC5lcXVhbChwbGFjZUJpZChzLCBhLCBzdGFydCAtIDEpLm9rLCBmYWxzZSwgXCJiZWxvdyB0aGUgb3BlbmluZyBiaWRcIik7XHJcbiAgICBhc3NlcnQuZXF1YWwocGxhY2VCaWQocywgYSwgc3RhcnQpLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChwbGFjZUJpZChzLCBiLCBzdGFydCArIDEpLm9rLCBmYWxzZSwgXCJiZWxvdyB0aGUgbWluaW11bSByYWlzZVwiKTtcclxuICAgIGFzc2VydC5lcXVhbChwbGFjZUJpZChzLCBiLCBzdGFydCArIDIwXzAwMCkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHJlc29sdmVBY3RpdmVBdWN0aW9uKHMpLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmJvYXJkW3N0cmVldC5pbmRleF0ub3duZXJQbGF5ZXJJZCwgYi5pZCk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYi5jYXNoLCBTVEFSVF9DQVNIIC0gc3RhcnQgLSAyMF8wMDApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGEuY2FzaCwgU1RBUlRfQ0FTSCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5hY3RpdmVBdWN0aW9uLCBudWxsKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImEgd2lubmVyIHdobyBjYW4gbm8gbG9uZ2VyIHBheSBnZXRzIG5vdGhpbmdcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IGEgPSBzLnBsYXllcnNbMF07XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIHN0YXJ0QXVjdGlvbihzLCBzdHJlZXQuaW5kZXgpO1xyXG4gICAgcGxhY2VCaWQocywgYSwgcy5hY3RpdmVBdWN0aW9uIS5jdXJyZW50QmlkKTtcclxuICAgIGEuY2FzaCA9IDA7XHJcbiAgICByZXNvbHZlQWN0aXZlQXVjdGlvbihzKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmJvYXJkW3N0cmVldC5pbmRleF0ub3duZXJQbGF5ZXJJZCwgbnVsbCk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYS5jYXNoLCAwKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImNhbm5vdCBhdWN0aW9uIGFuIG93bmVkIHN0cmVldFwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3Qgc3RyZWV0ID0gc3RyZWV0R3JvdXAocylbMF07XHJcbiAgICBnaXZlKHMsIHMucGxheWVyc1swXSwgW3N0cmVldF0pO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHN0YXJ0QXVjdGlvbihzLCBzdHJlZXQuaW5kZXgpLm9rLCBmYWxzZSk7XHJcbiAgfSk7XHJcbn0pO1xyXG5cclxuZGVzY3JpYmUoXCJ0cmFkZXNcIiwgKCkgPT4ge1xyXG4gIHRlc3QoXCJhbiBhY2NlcHRlZCB0cmFkZSBzd2FwcyBjYXNoIGFuZCBzdHJlZXRzXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBbYSwgYl0gPSBzLnBsYXllcnM7XHJcbiAgICBjb25zdCBbeCwgeV0gPSBzdHJlZXRHcm91cChzKTtcclxuICAgIGdpdmUocywgYSwgW3hdKTtcclxuICAgIGdpdmUocywgYiwgW3ldKTtcclxuICAgIGFzc2VydC5lcXVhbChwcm9wb3NlVHJhZGUocywgYSwgYiwgMTAwXzAwMCwgW3guaW5kZXhdLCAwLCBbeS5pbmRleF0pLm9rLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChyZXNwb25kVHJhZGUocywgMSwgYi5pZCwgdHJ1ZSkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbeC5pbmRleF0ub3duZXJQbGF5ZXJJZCwgYi5pZCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5ib2FyZFt5LmluZGV4XS5vd25lclBsYXllcklkLCBhLmlkKTtcclxuICAgIGFzc2VydC5lcXVhbChhLmNhc2gsIFNUQVJUX0NBU0ggLSAxMDBfMDAwKTtcclxuICAgIGFzc2VydC5lcXVhbChiLmNhc2gsIFNUQVJUX0NBU0ggKyAxMDBfMDAwKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcIm9ubHkgdGhlIHJlY2VpdmVyIGNhbiBhbnN3ZXIsIGFuZCBhIGRlY2xpbmVkIHRyYWRlIGNoYW5nZXMgbm90aGluZ1wiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZShbcGxheWVyKDEpLCBwbGF5ZXIoMiksIHBsYXllcigzKV0pO1xyXG4gICAgY29uc3QgW2EsIGIsIGNdID0gcy5wbGF5ZXJzO1xyXG4gICAgcHJvcG9zZVRyYWRlKHMsIGEsIGIsIDEwMF8wMDAsIFtdLCAwLCBbXSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmVzcG9uZFRyYWRlKHMsIDEsIGMuaWQsIHRydWUpLm9rLCBmYWxzZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmVzcG9uZFRyYWRlKHMsIDEsIGIuaWQsIGZhbHNlKS5vaywgdHJ1ZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmVzcG9uZFRyYWRlKHMsIDEsIGIuaWQsIHRydWUpLm9rLCBmYWxzZSwgXCJhbHJlYWR5IGFuc3dlcmVkXCIpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGEuY2FzaCwgU1RBUlRfQ0FTSCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJjYW5ub3Qgb2ZmZXIgc3RyZWV0cyB5b3UgZG8gbm90IG93biBvciBjYXNoIHlvdSBkbyBub3QgaGF2ZVwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgW2EsIGJdID0gcy5wbGF5ZXJzO1xyXG4gICAgY29uc3Qgc3RyZWV0ID0gc3RyZWV0R3JvdXAocylbMF07XHJcbiAgICBhc3NlcnQuZXF1YWwocHJvcG9zZVRyYWRlKHMsIGEsIGIsIDAsIFtzdHJlZXQuaW5kZXhdLCAwLCBbXSkub2ssIGZhbHNlKTtcclxuICAgIGFzc2VydC5lcXVhbChwcm9wb3NlVHJhZGUocywgYSwgYiwgU1RBUlRfQ0FTSCArIDEsIFtdLCAwLCBbXSkub2ssIGZhbHNlKTtcclxuICAgIGFzc2VydC5lcXVhbChwcm9wb3NlVHJhZGUocywgYSwgYSwgMCwgW10sIDAsIFtdKS5vaywgZmFsc2UpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwiYSBzdGFsZSBvZmZlciB3aG9zZSBzdHJlZXQgd2FzIHNvbGQgbWVhbndoaWxlIGlzIHJlZnVzZWQgYW5kIG1vdmVzIG5vIG1vbmV5XCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKFtwbGF5ZXIoMSksIHBsYXllcigyKSwgcGxheWVyKDMpXSk7XHJcbiAgICBjb25zdCBbYSwgYiwgY10gPSBzLnBsYXllcnM7XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIGdpdmUocywgYSwgW3N0cmVldF0pO1xyXG4gICAgLy8gQSBvZmZlcnMgdGhlIHN0cmVldCB0byBCIGZvciA1MDAgMDAwXHUyMDI2XHJcbiAgICBwcm9wb3NlVHJhZGUocywgYSwgYiwgMCwgW3N0cmVldC5pbmRleF0sIDUwMF8wMDAsIFtdKTtcclxuICAgIC8vIFx1MjAyNnRoZW4gc2VsbHMgdGhlIHNhbWUgc3RyZWV0IHRvIEMuXHJcbiAgICBwcm9wb3NlVHJhZGUocywgYSwgYywgMCwgW3N0cmVldC5pbmRleF0sIDEwMF8wMDAsIFtdKTtcclxuICAgIGFzc2VydC5lcXVhbChyZXNwb25kVHJhZGUocywgMiwgYy5pZCwgdHJ1ZSkub2ssIHRydWUpO1xyXG4gICAgLy8gQiBhY2NlcHRpbmcgdGhlIG9sZCBvZmZlciBtdXN0IG5vdCBwYXkgZm9yIGEgc3RyZWV0IEEgbm8gbG9uZ2VyIGhhcy5cclxuICAgIGFzc2VydC5lcXVhbChyZXNwb25kVHJhZGUocywgMSwgYi5pZCwgdHJ1ZSkub2ssIGZhbHNlKTtcclxuICAgIGFzc2VydC5lcXVhbChiLmNhc2gsIFNUQVJUX0NBU0gpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGEuY2FzaCwgU1RBUlRfQ0FTSCArIDEwMF8wMDApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbc3RyZWV0LmluZGV4XS5vd25lclBsYXllcklkLCBjLmlkKTtcclxuICB9KTtcclxufSk7XHJcblxyXG5kZXNjcmliZShcImphaWwgYW5kIHNwZWNpYWwgdGlsZXNcIiwgKCkgPT4ge1xyXG4gIGxldCByZWFsUmFuZG9tOiAoKSA9PiBudW1iZXI7XHJcbiAgYmVmb3JlRWFjaCgoKSA9PiB7XHJcbiAgICByZWFsUmFuZG9tID0gTWF0aC5yYW5kb207XHJcbiAgfSk7XHJcbiAgYWZ0ZXJFYWNoKCgpID0+IHtcclxuICAgIE1hdGgucmFuZG9tID0gcmVhbFJhbmRvbTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImEgcHJpc29uZXIgZ2V0cyB0aHJlZSBmcmVlIHRyaWVzIGF0IGEgZG91YmxlLCB0aGVuIG11c3QgcGF5IGJhaWxcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IHAgPSBzLnBsYXllcnNbMF07XHJcbiAgICBwLnBvc2l0aW9uID0gSkFJTF9JTkRFWDtcclxuICAgIHAuaW5KYWlsID0gdHJ1ZTtcclxuICAgIGZvciAobGV0IGkgPSAxOyBpIDw9IEpBSUxfRlJFRV9UUklFUzsgaSsrKSB7XHJcbiAgICAgIHMudHVyblBoYXNlID0gXCJyb2xsXCI7XHJcbiAgICAgIG5leHRSb2xsKHMsIHAsIDcpO1xyXG4gICAgICByb2xsRGljZUZvclBsYXllcihzLCBwKTtcclxuICAgICAgYXNzZXJ0LmVxdWFsKHAuaW5KYWlsLCB0cnVlKTtcclxuICAgICAgYXNzZXJ0LmVxdWFsKHAucG9zaXRpb24sIEpBSUxfSU5ERVgpO1xyXG4gICAgICBhc3NlcnQuZXF1YWwocC5qYWlsVHVybnMsIGkpO1xyXG4gICAgICBhc3NlcnQuZXF1YWwocC5jYXNoLCBTVEFSVF9DQVNIKTtcclxuICAgIH1cclxuICAgIGFzc2VydC5lcXVhbChtdXN0UGF5SmFpbFJlbGVhc2UocCksIHRydWUpO1xyXG5cclxuICAgIHMudHVyblBoYXNlID0gXCJyb2xsXCI7XHJcbiAgICBhc3NlcnQuZXF1YWwocGF5SmFpbFJlbGVhc2UocywgcCkub2ssIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHAuaW5KYWlsLCBmYWxzZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5jYXNoLCBTVEFSVF9DQVNIIC0gSkFJTF9SRUxFQVNFX0ZFRSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwicm9sbFwiKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImJhaWwgY2FuIGJlIHBhaWQgZWFybHksIGJ1dCBub3Qgd2l0aG91dCB0aGUgY2FzaCBvciBvdXRzaWRlIHRoZSByb2xsIHBoYXNlXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBwID0gcy5wbGF5ZXJzWzBdO1xyXG4gICAgcC5wb3NpdGlvbiA9IEpBSUxfSU5ERVg7XHJcbiAgICBwLmluSmFpbCA9IHRydWU7XHJcbiAgICBzLnR1cm5QaGFzZSA9IFwiZW5kX3R1cm5cIjtcclxuICAgIGFzc2VydC5lcXVhbChwYXlKYWlsUmVsZWFzZShzLCBwKS5vaywgZmFsc2UpO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcInJvbGxcIjtcclxuICAgIHAuY2FzaCA9IEpBSUxfUkVMRUFTRV9GRUUgLSAxO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHBheUphaWxSZWxlYXNlKHMsIHApLm9rLCBmYWxzZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5pbkphaWwsIHRydWUpO1xyXG4gICAgcC5jYXNoID0gSkFJTF9SRUxFQVNFX0ZFRTtcclxuICAgIGFzc2VydC5lcXVhbChwYXlKYWlsUmVsZWFzZShzLCBwKS5vaywgdHJ1ZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5jYXNoLCAwKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImEgZG91YmxlIGZyZWVzIGEgcHJpc29uZXIgZm9yIGZyZWVcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IHAgPSBzLnBsYXllcnNbMF07XHJcbiAgICBwLnBvc2l0aW9uID0gSkFJTF9JTkRFWDtcclxuICAgIHAuaW5KYWlsID0gdHJ1ZTtcclxuICAgIG5leHRSb2xsKHMsIHAsIDIpOyAvLyBvbmx5IDErMVxyXG4gICAgcm9sbERpY2VGb3JQbGF5ZXIocywgcCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5pbkphaWwsIGZhbHNlKTtcclxuICAgIGFzc2VydC5lcXVhbChwLmphaWxUdXJucywgMCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJzdG9wcGluZyBvbiB0aGUgamFpbCB0aWxlIGNoYXJnZXMgdGhlIHZpc2l0IGZlZVwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgcCA9IHMucGxheWVyc1swXTtcclxuICAgIHAucG9zaXRpb24gPSBKQUlMX0lOREVYIC0gNTtcclxuICAgIG5leHRSb2xsKHMsIHAsIDUpO1xyXG4gICAgcm9sbERpY2VGb3JQbGF5ZXIocywgcCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5wb3NpdGlvbiwgSkFJTF9JTkRFWCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5jYXNoLCBTVEFSVF9DQVNIIC0gSkFJTF9WSVNJVF9GRUUpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwiXHUyMDFDR28gdG8gamFpbFx1MjAxRCBzZW5kcyB0aGUgcGxheWVyIHRvIGphaWxcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGNvbnN0IHAgPSBzLnBsYXllcnNbMF07XHJcbiAgICBjb25zdCBnb1RvSmFpbCA9IHMuYm9hcmQuZmluZCgodCkgPT4gdC50eXBlID09PSBcImdvX3RvX2phaWxcIik7XHJcbiAgICBpZiAoIWdvVG9KYWlsKSByZXR1cm47XHJcbiAgICBwLnBvc2l0aW9uID0gKGdvVG9KYWlsLmluZGV4IC0gNSArIEJPQVJEX1NJWkUpICUgQk9BUkRfU0laRTtcclxuICAgIG5leHRSb2xsKHMsIHAsIDUpO1xyXG4gICAgcm9sbERpY2VGb3JQbGF5ZXIocywgcCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5wb3NpdGlvbiwgSkFJTF9JTkRFWCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocC5pbkphaWwsIHRydWUpO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwiYmFua3J1cHRjeSBhbmQgdGhlIGVuZCBvZiB0aGUgZ2FtZVwiLCAoKSA9PiB7XHJcbiAgdGVzdChcImFzc2V0cyBnbyBiYWNrIHRvIHRoZSBiYW5rIGFuZCB0aGUgbGFzdCBwbGF5ZXIgc3RhbmRpbmcgd2luc1wiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgY29uc3QgW2EsIGJdID0gcy5wbGF5ZXJzO1xyXG4gICAgY29uc3QgZ3JvdXAgPSBzdHJlZXRHcm91cChzKTtcclxuICAgIGdpdmUocywgYSwgZ3JvdXApO1xyXG4gICAgcy5ib2FyZFtncm91cFswXS5pbmRleF0uaG91c2VzID0gMjtcclxuICAgIHMuYm9hcmRbZ3JvdXBbMV0uaW5kZXhdLmlzTW9ydGdhZ2VkID0gdHJ1ZTtcclxuICAgIGRlY2xhcmVQbGF5ZXJCYW5rcnVwdGN5KHMsIGEpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGEuaXNCYW5rcnVwdCwgdHJ1ZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoYS5jYXNoLCAwKTtcclxuICAgIGZvciAoY29uc3QgdCBvZiBncm91cCkge1xyXG4gICAgICBhc3NlcnQuZXF1YWwocy5ib2FyZFt0LmluZGV4XS5vd25lclBsYXllcklkLCBudWxsKTtcclxuICAgICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbdC5pbmRleF0uaG91c2VzLCAwKTtcclxuICAgICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbdC5pbmRleF0uaXNNb3J0Z2FnZWQsIGZhbHNlKTtcclxuICAgIH1cclxuICAgIGFzc2VydC5lcXVhbChzLndpbm5lckdhbWVQbGF5ZXJJZCwgYi5pZCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwiZmluaXNoZWRcIik7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJuZXQgd29ydGggY291bnRzIGNhc2gsIHN0cmVldHMsIGJyYW5jaGVzIGFuZCBkZWJ0XCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBjb25zdCBwID0gcy5wbGF5ZXJzWzBdO1xyXG4gICAgY29uc3QgW3gsIHldID0gc3RyZWV0R3JvdXAocyk7XHJcbiAgICBnaXZlKHMsIHAsIFt4LCB5XSk7XHJcbiAgICBzLmJvYXJkW3guaW5kZXhdLmhvdXNlcyA9IDE7XHJcbiAgICBzLmJvYXJkW3kuaW5kZXhdLmlzTW9ydGdhZ2VkID0gdHJ1ZTtcclxuICAgIHAuZGVidCA9IDEwMF8wMDA7XHJcbiAgICBhc3NlcnQuZXF1YWwoXHJcbiAgICAgIGNhbGN1bGF0ZU5ldFdvcnRoKHMsIHApLFxyXG4gICAgICBTVEFSVF9DQVNIICsgeC5wcmljZSArIHguaG91c2VDb3N0ICsgTWF0aC5mbG9vcih5LnByaWNlICogMC41KSAtIDEwMF8wMDAsXHJcbiAgICApO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwidHVybiBvcmRlclwiLCAoKSA9PiB7XHJcbiAgdGVzdChcInBhc3NlcyB0aGUgdHVybiBpbiBvcmRlciwgc2tpcHBpbmcgYmFua3J1cHQgcGxheWVyc1wiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZShbcGxheWVyKDEpLCBwbGF5ZXIoMiksIHBsYXllcigzKV0pO1xyXG4gICAgcy5wbGF5ZXJzWzFdLmlzQmFua3J1cHQgPSB0cnVlO1xyXG4gICAgYWR2YW5jZVR1cm4ocyk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCwgMyk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuTnVtYmVyLCAyKTtcclxuICAgIGFzc2VydC5lcXVhbChzLnR1cm5QaGFzZSwgXCJyb2xsXCIpO1xyXG4gICAgYWR2YW5jZVR1cm4ocyk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCwgMSk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJhIHBsYXllciBvbiBcdTIwMUNTa2lwXHUyMDFEIG1pc3NlcyBleGFjdGx5IG9uZSB0dXJuXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKFtwbGF5ZXIoMSksIHBsYXllcigyKSwgcGxheWVyKDMpXSk7XHJcbiAgICBzLnBsYXllcnNbMV0uc2tpcE5leHRUdXJuID0gdHJ1ZTtcclxuICAgIGFkdmFuY2VUdXJuKHMpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQsIDMpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMucGxheWVyc1sxXS5za2lwTmV4dFR1cm4sIGZhbHNlKTtcclxuICAgIGFkdmFuY2VUdXJuKHMpO1xyXG4gICAgYWR2YW5jZVR1cm4ocyk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCwgMik7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJib3RzIHdhaXQgdGhlaXIgdHVybiBhbmQgbW92ZSBvbmUgYXQgYSB0aW1lXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKFtwbGF5ZXIoMSksIHBsYXllcigyLCB7IGlzQm90OiB0cnVlIH0pLCBwbGF5ZXIoMywgeyBpc0JvdDogdHJ1ZSB9KV0pO1xyXG4gICAgYWR2YW5jZVR1cm4ocyk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCwgMik7XHJcbiAgICBhc3NlcnQuZXF1YWwoaXNCb3RUdXJuUGVuZGluZyhzKSwgdHJ1ZSwgXCJ0aGUgYm90IGhhcyBub3QgbW92ZWQgeWV0XCIpO1xyXG4gICAgY29uc3QgZHVlID0gYm90VHVybkR1ZUF0KHMpITtcclxuICAgIGFzc2VydC5lcXVhbChkdWUsIERhdGUucGFyc2Uocy50dXJuU3RhcnRlZEF0ISkgKyBCT1RfVFVSTl9ERUxBWV9NUyk7XHJcblxyXG4gICAgcnVuUGVuZGluZ0JvdFR1cm4ocywgQ1JFRElUX0xJTUlUKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkLCAzLCBcImV4YWN0bHkgb25lIGJvdCBtb3ZlZFwiKTtcclxuICAgIGFzc2VydC5lcXVhbChpc0JvdFR1cm5QZW5kaW5nKHMpLCB0cnVlKTtcclxuICAgIHJ1blBlbmRpbmdCb3RUdXJuKHMsIENSRURJVF9MSU1JVCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCwgMSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoaXNCb3RUdXJuUGVuZGluZyhzKSwgZmFsc2UsIFwiYSBodW1hbidzIHR1cm4gaXMgbmV2ZXIgcGxheWVkIGJ5IHRoZSBzZXJ2ZXJcIik7XHJcbiAgICBydW5QZW5kaW5nQm90VHVybihzLCBDUkVESVRfTElNSVQpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQsIDEpO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwidHVybiB0aW1lclwiLCAoKSA9PiB7XHJcbiAgdGVzdChcInRoZSBkZWFkbGluZSBpcyB0aGUgcm9vbSdzIHRpbWVyIGNvdW50ZWQgZnJvbSB0aGUgc3RhcnQgb2YgdGhlIHR1cm5cIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIHMudHVyblN0YXJ0ZWRBdCA9IG5ldyBEYXRlKDFfMDAwXzAwMCkudG9JU09TdHJpbmcoKTtcclxuICAgIGFzc2VydC5lcXVhbCh0dXJuRGVhZGxpbmVBdChzLCAxMjApLCAxXzAwMF8wMDAgKyAxMjBfMDAwKTtcclxuICAgIHMudHVyblBoYXNlID0gXCJhY3Rpb25cIjtcclxuICAgIGFzc2VydC5lcXVhbCh0dXJuRGVhZGxpbmVBdChzLCAxMjApLCAxXzAwMF8wMDAgKyAxMjBfMDAwLCBcImRlY2lkaW5nIHdoYXQgdG8gZG8gc3RpbGwgY291bnRzXCIpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHR1cm5EZWFkbGluZUF0KHMsIDEpLCAxXzAwMF8wMDAgKyBNSU5fVFVSTl9USU1FUl9TRUMgKiAxMDAwLCBcIm5ldmVyIHNob3J0ZXIgdGhhbiB0aGUgbWluaW11bVwiKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcImEgbmV3IHR1cm4gcmVzdGFydHMgdGhlIGNsb2NrXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKCk7XHJcbiAgICBzLnR1cm5TdGFydGVkQXQgPSBuZXcgRGF0ZSgxXzAwMF8wMDApLnRvSVNPU3RyaW5nKCk7XHJcbiAgICBhZHZhbmNlVHVybihzKTtcclxuICAgIGNvbnN0IGRlYWRsaW5lID0gdHVybkRlYWRsaW5lQXQocywgNjApITtcclxuICAgIGFzc2VydC5vayhkZWFkbGluZSA+PSBEYXRlLm5vdygpICsgNTlfMDAwKTtcclxuICB9KTtcclxuXHJcbiAgdGVzdChcIm5vIGRlYWRsaW5lIGZvciBib3RzLCBhdWN0aW9ucyBvciBhIGZpbmlzaGVkIGdhbWVcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoW3BsYXllcigxLCB7IGlzQm90OiB0cnVlIH0pLCBwbGF5ZXIoMildKTtcclxuICAgIGFzc2VydC5lcXVhbCh0dXJuRGVhZGxpbmVBdChzLCA2MCksIG51bGwsIFwiYm90cyBhcmUgcGxheWVkIGJ5IHRoZSBzZXJ2ZXJcIik7XHJcbiAgICBzLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkID0gMjtcclxuICAgIHMudHVyblBoYXNlID0gXCJhdWN0aW9uXCI7XHJcbiAgICBhc3NlcnQuZXF1YWwodHVybkRlYWRsaW5lQXQocywgNjApLCBudWxsLCBcInRoZSBhdWN0aW9uIGhhcyBpdHMgb3duIGNsb2NrXCIpO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcImVuZF90dXJuXCI7XHJcbiAgICBhc3NlcnQuZXF1YWwodHVybkRlYWRsaW5lQXQocywgNjApLCBudWxsLCBcInRoZSB0dXJuIGlzIGFscmVhZHkgb3ZlclwiKTtcclxuICAgIHMudHVyblBoYXNlID0gXCJmaW5pc2hlZFwiO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHR1cm5EZWFkbGluZUF0KHMsIDYwKSwgbnVsbCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJydW5uaW5nIG91dCBvZiB0aW1lIGtub2NrcyB0aGUgcGxheWVyIG91dCBhbmQgcGFzc2VzIHRoZSB0dXJuXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKFtwbGF5ZXIoMSksIHBsYXllcigyKSwgcGxheWVyKDMpXSk7XHJcbiAgICBjb25zdCBbbGF0ZSwgYl0gPSBzLnBsYXllcnM7XHJcbiAgICBjb25zdCBzdHJlZXQgPSBzdHJlZXRHcm91cChzKVswXTtcclxuICAgIGdpdmUocywgbGF0ZSwgW3N0cmVldF0pO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcImV2ZW50X2NhcmRfY2hvaWNlXCI7XHJcbiAgICBzLnBlbmRpbmdFdmVudENhcmRDaG9pY2UgPSB7IHBsYXllcklkOiBsYXRlLmlkLCBjYXJkS2V5czogW1wiYVwiLCBcImJcIl0gfTtcclxuICAgIGVsaW1pbmF0ZUZvclRpbWVvdXQocyk7XHJcbiAgICBhc3NlcnQuZXF1YWwobGF0ZS5pc0JhbmtydXB0LCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChsYXRlLmNhc2gsIDApO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbc3RyZWV0LmluZGV4XS5vd25lclBsYXllcklkLCBudWxsLCBcInRoZWlyIHN0cmVldHMgZ28gYmFjayB0byB0aGUgYmFua1wiKTtcclxuICAgIGFzc2VydC5lcXVhbChzLnBlbmRpbmdFdmVudENhcmRDaG9pY2UsIHVuZGVmaW5lZCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCwgYi5pZCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwicm9sbFwiKTtcclxuICAgIGFzc2VydC5lcXVhbChzLndpbm5lckdhbWVQbGF5ZXJJZCwgbnVsbCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJ3aGVuIG9ubHkgb25lIHBsYXllciBpcyBsZWZ0IGFmdGVyIGEgdGltZW91dCwgdGhleSB3aW5cIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGVsaW1pbmF0ZUZvclRpbWVvdXQocyk7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwiZmluaXNoZWRcIik7XHJcbiAgICBhc3NlcnQuZXF1YWwocy53aW5uZXJHYW1lUGxheWVySWQsIHMucGxheWVyc1sxXS5pZCk7XHJcbiAgfSk7XHJcbn0pO1xyXG5cclxuZGVzY3JpYmUoXCJhZG1pbiByZW1vdmVzIGEgcGxheWVyIGZyb20gYSBtYXRjaFwiLCAoKSA9PiB7XHJcbiAgdGVzdChcInNvbWVvbmUgZWxzZSdzIHR1cm4gY2FycmllcyBvbiB1bnRvdWNoZWRcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoW3BsYXllcigxKSwgcGxheWVyKDIpLCBwbGF5ZXIoMyldKTtcclxuICAgIGNvbnN0IFtjdXJyZW50LCAsIGdvbmVdID0gcy5wbGF5ZXJzO1xyXG4gICAgY29uc3Qgc3RyZWV0ID0gc3RyZWV0R3JvdXAocylbMF07XHJcbiAgICBnaXZlKHMsIGdvbmUsIFtzdHJlZXRdKTtcclxuICAgIHMudHVyblBoYXNlID0gXCJhY3Rpb25cIjtcclxuICAgIHMucGVuZGluZ1RyYWRlcy5wdXNoKHsgaWQ6IDEsIGZyb21HYW1lUGxheWVySWQ6IGN1cnJlbnQuaWQsIGZyb21Vc2VybmFtZTogXCJQMVwiLCB0b0dhbWVQbGF5ZXJJZDogZ29uZS5pZCwgdG9Vc2VybmFtZTogXCJQM1wiLCBvZmZlckNhc2g6IDEwLCBvZmZlclRpbGVJbmRpY2VzOiBbXSwgcmVxdWVzdENhc2g6IDAsIHJlcXVlc3RUaWxlSW5kaWNlczogW10sIHN0YXR1czogXCJwZW5kaW5nXCIgfSBhcyBTdG9yZWRSb29tU3RhdGVbXCJwZW5kaW5nVHJhZGVzXCJdW251bWJlcl0pO1xyXG5cclxuICAgIGFzc2VydC5lcXVhbChyZW1vdmVQbGF5ZXJGcm9tTWF0Y2gocywgZ29uZS5pZCwgXCJyZW1vdmVkXCIpLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChnb25lLmlzQmFua3J1cHQsIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYm9hcmRbc3RyZWV0LmluZGV4XS5vd25lclBsYXllcklkLCBudWxsLCBcImFzc2V0cyBnbyBiYWNrIHRvIHRoZSBiYW5rXCIpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQsIGN1cnJlbnQuaWQpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMudHVyblBoYXNlLCBcImFjdGlvblwiLCBcInRoZSBjdXJyZW50IHBsYXllcidzIHBoYXNlIGlzIGtlcHRcIik7XHJcbiAgICBhc3NlcnQuZXF1YWwocy5wZW5kaW5nVHJhZGVzWzBdLnN0YXR1cywgXCJkZWNsaW5lZFwiLCBcInRoZWlyIHRyYWRlcyBhcmUgY2FuY2VsbGVkXCIpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwicmVtb3ZpbmcgdGhlIGN1cnJlbnQgcGxheWVyIHBhc3NlcyB0aGUgdHVybiBvblwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZShbcGxheWVyKDEpLCBwbGF5ZXIoMiksIHBsYXllcigzKV0pO1xyXG4gICAgY29uc3QgW2N1cnJlbnQsIG5leHRdID0gcy5wbGF5ZXJzO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcImF1Y3Rpb25cIjtcclxuICAgIHMuYWN0aXZlQXVjdGlvbiA9IHsgdGlsZUluZGV4OiAxLCB0aWxlS2V5OiBcInhcIiwgY3VycmVudEJpZDogMTAsIGhpZ2hlc3RCaWRkZXJJZDogbmV4dC5pZCwgaGlnaGVzdEJpZGRlck5hbWU6IFwiUDJcIiwgbWluSW5jcmVtZW50OiAxLCBlbmRzQXQ6IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKSB9O1xyXG4gICAgcmVtb3ZlUGxheWVyRnJvbU1hdGNoKHMsIGN1cnJlbnQuaWQsIFwicmVtb3ZlZFwiKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkLCBuZXh0LmlkKTtcclxuICAgIGFzc2VydC5lcXVhbChzLnR1cm5QaGFzZSwgXCJyb2xsXCIpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMuYWN0aXZlQXVjdGlvbiwgbnVsbCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJ0aGVpciBiaWQgaXMgd2l0aGRyYXduIGZyb20gc29tZW9uZSBlbHNlJ3MgYXVjdGlvblwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZShbcGxheWVyKDEpLCBwbGF5ZXIoMiksIHBsYXllcigzKV0pO1xyXG4gICAgY29uc3QgYmlkZGVyID0gcy5wbGF5ZXJzWzJdO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcImF1Y3Rpb25cIjtcclxuICAgIHMuYWN0aXZlQXVjdGlvbiA9IHsgdGlsZUluZGV4OiAxLCB0aWxlS2V5OiBcInhcIiwgY3VycmVudEJpZDogMTAsIGhpZ2hlc3RCaWRkZXJJZDogYmlkZGVyLmlkLCBoaWdoZXN0QmlkZGVyTmFtZTogXCJQM1wiLCBtaW5JbmNyZW1lbnQ6IDEsIGVuZHNBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpIH07XHJcbiAgICByZW1vdmVQbGF5ZXJGcm9tTWF0Y2gocywgYmlkZGVyLmlkLCBcInJlbW92ZWRcIik7XHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwiYXVjdGlvblwiKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmFjdGl2ZUF1Y3Rpb24/LmhpZ2hlc3RCaWRkZXJJZCwgbnVsbCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJ0aGUgbGFzdCBwbGF5ZXIgbGVmdCB3aW5zOyByZW1vdmluZyB0d2ljZSBkb2VzIG5vdGhpbmdcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoKTtcclxuICAgIGFzc2VydC5lcXVhbChyZW1vdmVQbGF5ZXJGcm9tTWF0Y2gocywgMiwgXCJyZW1vdmVkXCIpLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChzLnR1cm5QaGFzZSwgXCJmaW5pc2hlZFwiKTtcclxuICAgIGFzc2VydC5lcXVhbChzLndpbm5lckdhbWVQbGF5ZXJJZCwgMSk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmVtb3ZlUGxheWVyRnJvbU1hdGNoKHMsIDIsIFwicmVtb3ZlZFwiKSwgZmFsc2UpO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwidGVtcGxlIGJsZXNzaW5nIGFuZCBjdXJzZVwiLCAoKSA9PiB7XHJcbiAgY29uc3QgbGF0ZXIgPSAoKSA9PiBuZXcgRGF0ZShEYXRlLm5vdygpICsgM182MDBfMDAwKS50b0lTT1N0cmluZygpO1xyXG5cclxuICB0ZXN0KFwiYmxlc3NpbmcgYWRkcyAxNSUsIGN1cnNlIHRha2VzIDE1JSwgbm90aGluZyBvdGhlcndpc2VcIiwgKCkgPT4ge1xyXG4gICAgYXNzZXJ0LmVxdWFsKHRlbXBsZVBheW91dChwbGF5ZXIoMSwgeyB0ZW1wbGVFZmZlY3Q6IHsga2luZDogXCJibGVzc2luZ1wiLCB1bnRpbDogbGF0ZXIoKSB9IH0pLCAyMDAwMDApLmFtb3VudCwgMjMwMDAwKTtcclxuICAgIGFzc2VydC5lcXVhbCh0ZW1wbGVQYXlvdXQocGxheWVyKDEsIHsgdGVtcGxlRWZmZWN0OiB7IGtpbmQ6IFwiY3Vyc2VcIiwgdW50aWw6IGxhdGVyKCkgfSB9KSwgMjAwMDAwKS5hbW91bnQsIDE3MDAwMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwodGVtcGxlUGF5b3V0KHBsYXllcigxKSwgMjAwMDAwKS5hbW91bnQsIDIwMDAwMCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJhbiBleHBpcmVkIGVmZmVjdCBhbmQgYm90cyBhcmUgbm90IGFmZmVjdGVkXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHBhc3QgPSBuZXcgRGF0ZShEYXRlLm5vdygpIC0gMTAwMCkudG9JU09TdHJpbmcoKTtcclxuICAgIGFzc2VydC5lcXVhbCh0ZW1wbGVQYXlvdXQocGxheWVyKDEsIHsgdGVtcGxlRWZmZWN0OiB7IGtpbmQ6IFwiYmxlc3NpbmdcIiwgdW50aWw6IHBhc3QgfSB9KSwgMTAwMCkuYW1vdW50LCAxMDAwKTtcclxuICAgIGFzc2VydC5lcXVhbCh0ZW1wbGVQYXlvdXQocGxheWVyKDEsIHsgaXNCb3Q6IHRydWUsIHRlbXBsZUVmZmVjdDogeyBraW5kOiBcImN1cnNlXCIsIHVudGlsOiBsYXRlcigpIH0gfSksIDEwMDApLmFtb3VudCwgMTAwMCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJhIGJsZXNzZWQgcGxheWVyJ3MgY2FzaW5vIHdpbiBpcyAxNSUgYmlnZ2VyXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKFtwbGF5ZXIoMSwgeyBwb3NpdGlvbjogMjEsIHRlbXBsZUVmZmVjdDogeyBraW5kOiBcImJsZXNzaW5nXCIsIHVudGlsOiBsYXRlcigpIH0gfSksIHBsYXllcigyKV0pO1xyXG4gICAgcy50dXJuUGhhc2UgPSBcImFjdGlvblwiO1xyXG4gICAgY29uc3QgZ3AgPSBzLnBsYXllcnNbMF07XHJcbiAgICBjb25zdCBiZWZvcmUgPSBncC5jYXNoO1xyXG4gICAgY29uc3QgcmFuZG9tID0gTWF0aC5yYW5kb207XHJcbiAgICBNYXRoLnJhbmRvbSA9ICgpID0+IDA7IC8vIHRoZSB3aGVlbCBsYW5kcyBvbiByZWRcclxuICAgIHRyeSB7XHJcbiAgICAgIGFzc2VydC5lcXVhbChwbGFjZUNhc2lub0JldChzLCBncCwgXCJyZWRcIiwgMTAwKS5vaywgdHJ1ZSk7XHJcbiAgICB9IGZpbmFsbHkge1xyXG4gICAgICBNYXRoLnJhbmRvbSA9IHJhbmRvbTtcclxuICAgIH1cclxuICAgIGFzc2VydC5lcXVhbChncC5jYXNoLCBiZWZvcmUgLSAxMDAgKyAyMzApO1xyXG4gIH0pO1xyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwibG9uZyBib3QgZ2FtZXMga2VlcCB0aGUgcnVsZXMgaW50YWN0XCIsICgpID0+IHtcclxuICBsZXQgcmVhbFJhbmRvbTogKCkgPT4gbnVtYmVyO1xyXG4gIGJlZm9yZUVhY2goKCkgPT4ge1xyXG4gICAgcmVhbFJhbmRvbSA9IE1hdGgucmFuZG9tO1xyXG4gIH0pO1xyXG4gIGFmdGVyRWFjaCgoKSA9PiB7XHJcbiAgICBNYXRoLnJhbmRvbSA9IHJlYWxSYW5kb207XHJcbiAgfSk7XHJcblxyXG4gIGZvciAoY29uc3Qgc2VlZCBvZiBbMSwgNywgNDIsIDEyMzQsIDk5OTkxXSkge1xyXG4gICAgdGVzdChgc2VlZCAke3NlZWR9OiA2MDAgYm90IHR1cm5zYCwgKHQpID0+IHtcclxuICAgICAgLy8gU21hbGwgZGV0ZXJtaW5pc3RpYyBQUk5HIHNvIGEgZmFpbHVyZSBjYW4gYmUgcmVwbGF5ZWQuXHJcbiAgICAgIGxldCB4ID0gc2VlZDtcclxuICAgICAgTWF0aC5yYW5kb20gPSAoKSA9PiB7XHJcbiAgICAgICAgeCA9ICh4ICogMTEwMzUxNTI0NSArIDEyMzQ1KSAlIDIxNDc0ODM2NDg7XHJcbiAgICAgICAgcmV0dXJuIHggLyAyMTQ3NDgzNjQ4O1xyXG4gICAgICB9O1xyXG4gICAgICBjb25zdCBzID0gZ2FtZShbMSwgMiwgMywgNF0ubWFwKChpZCkgPT4gcGxheWVyKGlkLCB7IGlzQm90OiB0cnVlIH0pKSk7XHJcbiAgICAgIHMuY3VycmVudFR1cm5HYW1lUGxheWVySWQgPSAxO1xyXG4gICAgICBjb25zdCBpc092ZXIgPSAoKSA9PiAocy50dXJuUGhhc2UgYXMgc3RyaW5nKSA9PT0gXCJmaW5pc2hlZFwiO1xyXG4gICAgICBsZXQgcGxheWVkID0gMDtcclxuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2MDAgJiYgIWlzT3ZlcigpOyBpKyspIHtcclxuICAgICAgICBwbGF5ZWQrKztcclxuICAgICAgICBjb25zdCBiZWZvcmUgPSBzLnR1cm5OdW1iZXI7XHJcbiAgICAgICAgcnVuUGVuZGluZ0JvdFR1cm4ocywgQ1JFRElUX0xJTUlUKTtcclxuICAgICAgICBjb25zdCBpZHMgPSBuZXcgU2V0KHMucGxheWVycy5tYXAoKHApID0+IHAuaWQpKTtcclxuICAgICAgICBmb3IgKGNvbnN0IHAgb2Ygcy5wbGF5ZXJzKSB7XHJcbiAgICAgICAgICBhc3NlcnQub2soTnVtYmVyLmlzU2FmZUludGVnZXIocC5jYXNoKSAmJiBwLmNhc2ggPj0gMCwgYHR1cm4gJHtpfTogJHtwLnVzZXJuYW1lfSBjYXNoICR7cC5jYXNofWApO1xyXG4gICAgICAgICAgYXNzZXJ0Lm9rKHAuZGVidCA+PSAwICYmIHAuZGVidCA8PSBDUkVESVRfTElNSVQsIGB0dXJuICR7aX06ICR7cC51c2VybmFtZX0gZGVidCAke3AuZGVidH1gKTtcclxuICAgICAgICAgIGFzc2VydC5vayhwLnBvc2l0aW9uID49IDAgJiYgcC5wb3NpdGlvbiA8IEJPQVJEX1NJWkUpO1xyXG4gICAgICAgIH1cclxuICAgICAgICBmb3IgKGNvbnN0IHQgb2Ygcy5ib2FyZCkge1xyXG4gICAgICAgICAgYXNzZXJ0Lm9rKHQub3duZXJQbGF5ZXJJZCA9PT0gbnVsbCB8fCBpZHMuaGFzKHQub3duZXJQbGF5ZXJJZCkpO1xyXG4gICAgICAgICAgaWYgKHQub3duZXJQbGF5ZXJJZCAhPT0gbnVsbCkge1xyXG4gICAgICAgICAgICBhc3NlcnQuZXF1YWwocy5wbGF5ZXJzLmZpbmQoKHApID0+IHAuaWQgPT09IHQub3duZXJQbGF5ZXJJZCkhLmlzQmFua3J1cHQsIGZhbHNlLCBgdHVybiAke2l9OiBiYW5rcnVwdCBvd25lcmApO1xyXG4gICAgICAgICAgfVxyXG4gICAgICAgICAgYXNzZXJ0Lm9rKHQuaG91c2VzID49IDAgJiYgdC5ob3VzZXMgPD0gNSk7XHJcbiAgICAgICAgICBpZiAodC5ob3VzZXMgPiAwKSBhc3NlcnQuZXF1YWwodC5pc01vcnRnYWdlZCwgZmFsc2UpO1xyXG4gICAgICAgIH1cclxuICAgICAgICBhc3NlcnQub2soKHMuamFja3BvdFBvb2wgPz8gMCkgPj0gMCk7XHJcbiAgICAgICAgaWYgKCFpc092ZXIoKSkge1xyXG4gICAgICAgICAgYXNzZXJ0Lm9rKHMudHVybk51bWJlciA+IGJlZm9yZSwgYHR1cm4gJHtpfTogdGhlIGdhbWUgbW92ZWQgb25gKTtcclxuICAgICAgICAgIGNvbnN0IGN1cnJlbnQgPSBzLnBsYXllcnMuZmluZCgocCkgPT4gcC5pZCA9PT0gcy5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCk7XHJcbiAgICAgICAgICBhc3NlcnQub2soY3VycmVudCAmJiAhY3VycmVudC5pc0JhbmtydXB0LCBgdHVybiAke2l9OiBjdXJyZW50IHBsYXllciBpcyBhbGl2ZWApO1xyXG4gICAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgICBjb25zdCBhbGl2ZSA9IHMucGxheWVycy5maWx0ZXIoKHApID0+ICFwLmlzQmFua3J1cHQpO1xyXG4gICAgICAgICAgYXNzZXJ0LmVxdWFsKGFsaXZlLmxlbmd0aCwgMSk7XHJcbiAgICAgICAgICBhc3NlcnQuZXF1YWwocy53aW5uZXJHYW1lUGxheWVySWQsIGFsaXZlWzBdLmlkKTtcclxuICAgICAgICB9XHJcbiAgICAgIH1cclxuICAgICAgLy8gQSBnYW1lIHRoYXQgZW5kcyB2ZXJ5IGVhcmx5IHdvdWxkIHByb3ZlIGxpdHRsZS5cclxuICAgICAgYXNzZXJ0Lm9rKHBsYXllZCA+PSAxMDAsIGBvbmx5ICR7cGxheWVkfSB0dXJucyB3ZXJlIHBsYXllZGApO1xyXG4gICAgICBjb25zdCBvd25lZCA9IHMuYm9hcmQuZmlsdGVyKCh0KSA9PiB0Lm93bmVyUGxheWVySWQgIT09IG51bGwpLmxlbmd0aDtcclxuICAgICAgY29uc3QgYnVpbHQgPSBzLmJvYXJkLnJlZHVjZSgobiwgdCkgPT4gbiArIHQuaG91c2VzLCAwKTtcclxuICAgICAgdC5kaWFnbm9zdGljKGAke3BsYXllZH0gdHVybnMsICR7b3duZWR9IHRpbGVzIG93bmVkLCAke2J1aWx0fSBicmFuY2hlcywgJHtpc092ZXIoKSA/IFwiZmluaXNoZWRcIiA6IFwic3RpbGwgcnVubmluZ1wifWApO1xyXG4gICAgfSk7XHJcbiAgfVxyXG59KTtcclxuXHJcbmRlc2NyaWJlKFwidG91cm5hbWVudCBib3RzXCIsICgpID0+IHtcclxuICBsZXQgcmVhbFJhbmRvbTogKCkgPT4gbnVtYmVyO1xyXG4gIGJlZm9yZUVhY2goKCkgPT4geyByZWFsUmFuZG9tID0gTWF0aC5yYW5kb207IH0pO1xyXG4gIGFmdGVyRWFjaCgoKSA9PiB7IE1hdGgucmFuZG9tID0gcmVhbFJhbmRvbTsgfSk7XHJcblxyXG4gIHRlc3QoXCJzdHJvbmcgYm90cyBiZWF0IG9yZGluYXJ5IGJvdHMgYW5kIGtlZXAgdGhlIHJ1bGVzXCIsICh0KSA9PiB7XHJcbiAgICBsZXQgc3Ryb25nV2lucyA9IDA7XHJcbiAgICBsZXQgZ2FtZXMgPSAwO1xyXG4gICAgZm9yIChsZXQgc2VlZCA9IDE7IHNlZWQgPD0gODA7IHNlZWQrKykge1xyXG4gICAgICBsZXQgeCA9IHNlZWQgKiA3OTE5O1xyXG4gICAgICBNYXRoLnJhbmRvbSA9ICgpID0+IHtcclxuICAgICAgICB4ID0gKHggKiAxMTAzNTE1MjQ1ICsgMTIzNDUpICUgMjE0NzQ4MzY0ODtcclxuICAgICAgICByZXR1cm4geCAvIDIxNDc0ODM2NDg7XHJcbiAgICAgIH07XHJcbiAgICAgIC8vIFNlYXRzIGFsdGVybmF0ZSBzbyBuZWl0aGVyIHNpZGUgYWx3YXlzIG1vdmVzIGZpcnN0LlxyXG4gICAgICBjb25zdCBzdHJvbmdGaXJzdCA9IHNlZWQgJSAyID09PSAwO1xyXG4gICAgICBjb25zdCBzID0gZ2FtZShbMSwgMiwgMywgNF0ubWFwKChpZCkgPT4gcGxheWVyKGlkLCB7IGlzQm90OiB0cnVlLCAuLi4oKGlkICUgMiA9PT0gMCkgPT09IHN0cm9uZ0ZpcnN0ID8geyBib3RMZXZlbDogXCJzdHJvbmdcIiBhcyBjb25zdCB9IDoge30pIH0pKSk7XHJcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTUwMCAmJiAocy50dXJuUGhhc2UgYXMgc3RyaW5nKSAhPT0gXCJmaW5pc2hlZFwiOyBpKyspIHtcclxuICAgICAgICBydW5QZW5kaW5nQm90VHVybihzLCBDUkVESVRfTElNSVQpO1xyXG4gICAgICAgIGZvciAoY29uc3QgcCBvZiBzLnBsYXllcnMpIHtcclxuICAgICAgICAgIGFzc2VydC5vayhOdW1iZXIuaXNTYWZlSW50ZWdlcihwLmNhc2gpICYmIHAuY2FzaCA+PSAwLCBgc2VlZCAke3NlZWR9IHR1cm4gJHtpfTogY2FzaCAke3AuY2FzaH1gKTtcclxuICAgICAgICAgIGFzc2VydC5vayhwLmRlYnQgPj0gMCAmJiBwLmRlYnQgPD0gQ1JFRElUX0xJTUlULCBgc2VlZCAke3NlZWR9IHR1cm4gJHtpfTogZGVidCAke3AuZGVidH1gKTtcclxuICAgICAgICB9XHJcbiAgICAgIH1cclxuICAgICAgY29uc3QgbGVhZGVyID0gWy4uLnMucGxheWVyc10uc29ydCgoYSwgYikgPT5cclxuICAgICAgICAocy53aW5uZXJHYW1lUGxheWVySWQgPT09IGIuaWQgPyAxIDogMCkgLSAocy53aW5uZXJHYW1lUGxheWVySWQgPT09IGEuaWQgPyAxIDogMCkgfHxcclxuICAgICAgICAoYi5pc0JhbmtydXB0ID8gMCA6IGNhbGN1bGF0ZU5ldFdvcnRoKHMsIGIpKSAtIChhLmlzQmFua3J1cHQgPyAwIDogY2FsY3VsYXRlTmV0V29ydGgocywgYSkpKVswXTtcclxuICAgICAgZ2FtZXMrKztcclxuICAgICAgaWYgKGxlYWRlci5ib3RMZXZlbCA9PT0gXCJzdHJvbmdcIikgc3Ryb25nV2lucysrO1xyXG4gICAgfVxyXG4gICAgdC5kaWFnbm9zdGljKGBzdHJvbmcgYm90cyBjYW1lIGZpcnN0IGluICR7c3Ryb25nV2luc30gb2YgJHtnYW1lc30gZ2FtZXNgKTtcclxuICAgIGFzc2VydC5vayhzdHJvbmdXaW5zIC8gZ2FtZXMgPiAwLjYsIGBzdHJvbmcgYm90cyB3b24gb25seSAke3N0cm9uZ1dpbnN9LyR7Z2FtZXN9YCk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJhIHRpbGUgdGhhdCBjb21wbGV0ZXMgYSBzZXQgaXMgd29ydGggbW9yZSB0byBhIHN0cm9uZyBib3RcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcyA9IGdhbWUoW3BsYXllcigxLCB7IGlzQm90OiB0cnVlLCBib3RMZXZlbDogXCJzdHJvbmdcIiB9KSwgcGxheWVyKDIpXSk7XHJcbiAgICBjb25zdCBbYSwgYl0gPSBzdHJlZXRHcm91cChzKTtcclxuICAgIGdpdmUocywgcy5wbGF5ZXJzWzBdLCBbYV0pO1xyXG4gICAgYXNzZXJ0Lm9rKHN0cm9uZ0JvdFRpbGVWYWx1ZShzLCBzLnBsYXllcnNbMF0sIGIpID4gYi5wcmljZSk7XHJcbiAgfSk7XHJcbn0pO1xyXG5cclxuXHJcbmRlc2NyaWJlKFwicm91bmQgbGltaXQgKHF1aWNrIGdhbWVzKVwiLCAoKSA9PiB7XHJcbiAgdGVzdChcInJvdW5kcyBjb3VudCBhdCB0aGUgZmlyc3Qgc2VhdCBhbmQgdGhlIHJpY2hlc3QgcGxheWVyIHdpbnMgYWZ0ZXIgdGhlIGxhc3Qgb25lXCIsICgpID0+IHtcclxuICAgIGNvbnN0IHMgPSBnYW1lKFtwbGF5ZXIoMSksIHBsYXllcigyLCB7IGNhc2g6IDNfMDAwXzAwMCB9KSwgcGxheWVyKDMpXSk7XHJcbiAgICBzLnJ1bGVzID0geyBzdGFydEJvbnVzOiAyMDBfMDAwLCBqYWNrcG90U2hhcmU6IDAuMSwgcm91bmRMaW1pdDogMiB9O1xyXG4gICAgcy5yb3VuZE51bWJlciA9IDE7XHJcbiAgICBhZHZhbmNlVHVybihzKTsgLy8gUDJcclxuICAgIGFkdmFuY2VUdXJuKHMpOyAvLyBQM1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMucm91bmROdW1iZXIsIDEpO1xyXG4gICAgYWR2YW5jZVR1cm4ocyk7IC8vIGJhY2sgdG8gUDE6IHJvdW5kIDJcclxuICAgIGFzc2VydC5lcXVhbChzLnJvdW5kTnVtYmVyLCAyKTtcclxuICAgIGFzc2VydC5lcXVhbChzLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkLCAxKTtcclxuICAgIGFkdmFuY2VUdXJuKHMpO1xyXG4gICAgYWR2YW5jZVR1cm4ocyk7XHJcbiAgICBhc3NlcnQubm90RXF1YWwocy50dXJuUGhhc2UsIFwiZmluaXNoZWRcIik7XHJcbiAgICBhZHZhbmNlVHVybihzKTsgLy8gcm91bmQgMiBpcyBvdmVyXHJcbiAgICBhc3NlcnQuZXF1YWwocy50dXJuUGhhc2UsIFwiZmluaXNoZWRcIik7XHJcbiAgICBhc3NlcnQuZXF1YWwocy53aW5uZXJHYW1lUGxheWVySWQsIDIpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHMucm91bmROdW1iZXIsIDIpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwicm9vbXMgd2l0aG91dCBhIHJvdW5kIGNvdW50ZXIgcGxheSBvblwiLCAoKSA9PiB7XHJcbiAgICBjb25zdCBzID0gZ2FtZSgpO1xyXG4gICAgcy5ydWxlcyA9IHsgc3RhcnRCb251czogMjAwXzAwMCwgamFja3BvdFNoYXJlOiAwLjEsIHJvdW5kTGltaXQ6IDEgfTtcclxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNjsgaSsrKSBhZHZhbmNlVHVybihzKTtcclxuICAgIGFzc2VydC5ub3RFcXVhbChzLnR1cm5QaGFzZSwgXCJmaW5pc2hlZFwiKTtcclxuICB9KTtcclxufSk7XHJcbiIsICJpbXBvcnQgdHlwZSB7XHJcbiAgU3RvcmVkQm9hcmRUaWxlLFxyXG4gIFN0b3JlZEV2ZW50Q2FyZCxcclxuICBTdG9yZWRHYW1lUGxheWVyLFxyXG4gIFN0b3JlZFJvb21TdGF0ZSxcclxuICBTdG9yZWRUcmFkZU9mZmVyLFxyXG59IGZyb20gXCJAd29ya3NwYWNlL2RiXCI7XHJcblxyXG5leHBvcnQgY29uc3QgUExBWUVSX0NPTE9SUyA9IFtcIiMyMkM1NUVcIiwgXCIjRUY0NDQ0XCIsIFwiIzNCODJGNlwiLCBcIiNGNUM1MThcIiwgXCIjQTg1NUY3XCIsIFwiIzA2QjZENFwiLCBcIiNFQzQ4OTlcIl07XHJcblxyXG5leHBvcnQgaW50ZXJmYWNlIFRpdGxlRGVmaW5pdGlvbiB7XHJcbiAga2V5OiBzdHJpbmc7XHJcbiAgbWluUmF0aW5nOiBudW1iZXI7XHJcbiAgbWluV2luczogbnVtYmVyO1xyXG4gIHJhcml0eTogXCJjb21tb25cIiB8IFwicmFyZVwiIHwgXCJlcGljXCIgfCBcImxlZ2VuZGFyeVwiO1xyXG59XHJcblxyXG5leHBvcnQgY29uc3QgVElUTEVTX0NBVEFMT0c6IFRpdGxlRGVmaW5pdGlvbltdID0gW1xyXG4gIHsga2V5OiBcInJvb2tpZVwiLCBtaW5SYXRpbmc6IDAsIG1pbldpbnM6IDAsIHJhcml0eTogXCJjb21tb25cIiB9LFxyXG4gIHsga2V5OiBcImxhbmRsb3JkXCIsIG1pblJhdGluZzogMTA1MCwgbWluV2luczogMSwgcmFyaXR5OiBcImNvbW1vblwiIH0sXHJcbiAgeyBrZXk6IFwiYnJva2VyXCIsIG1pblJhdGluZzogMTEyMCwgbWluV2luczogMywgcmFyaXR5OiBcImNvbW1vblwiIH0sXHJcbiAgeyBrZXk6IFwiYXVjdGlvbmVlclwiLCBtaW5SYXRpbmc6IDEyMDAsIG1pbldpbnM6IDUsIHJhcml0eTogXCJjb21tb25cIiB9LFxyXG4gIHsga2V5OiBcImJhbmtlclwiLCBtaW5SYXRpbmc6IDEyODAsIG1pbldpbnM6IDgsIHJhcml0eTogXCJyYXJlXCIgfSxcclxuICB7IGtleTogXCJkZWFsbWFrZXJcIiwgbWluUmF0aW5nOiAxMzUwLCBtaW5XaW5zOiAxMiwgcmFyaXR5OiBcInJhcmVcIiB9LFxyXG4gIHsga2V5OiBcIm5pZ2h0X293bFwiLCBtaW5SYXRpbmc6IDE0MjAsIG1pbldpbnM6IDE2LCByYXJpdHk6IFwicmFyZVwiIH0sXHJcbiAgeyBrZXk6IFwic3RyYXRlZ2lzdFwiLCBtaW5SYXRpbmc6IDE1MDAsIG1pbldpbnM6IDIyLCByYXJpdHk6IFwicmFyZVwiIH0sXHJcbiAgeyBrZXk6IFwiaGlnaF9yb2xsZXJcIiwgbWluUmF0aW5nOiAxNTgwLCBtaW5XaW5zOiAyOCwgcmFyaXR5OiBcImVwaWNcIiB9LFxyXG4gIHsga2V5OiBcInR5Y29vblwiLCBtaW5SYXRpbmc6IDE2NjAsIG1pbldpbnM6IDM1LCByYXJpdHk6IFwiZXBpY1wiIH0sXHJcbiAgeyBrZXk6IFwibWFnbmF0ZVwiLCBtaW5SYXRpbmc6IDE3NTAsIG1pbldpbnM6IDQ1LCByYXJpdHk6IFwiZXBpY1wiIH0sXHJcbiAgeyBrZXk6IFwiYmFyb25cIiwgbWluUmF0aW5nOiAxODUwLCBtaW5XaW5zOiA1NSwgcmFyaXR5OiBcImVwaWNcIiB9LFxyXG4gIHsga2V5OiBcIm9yYWNsZVwiLCBtaW5SYXRpbmc6IDE5NTAsIG1pbldpbnM6IDcwLCByYXJpdHk6IFwibGVnZW5kYXJ5XCIgfSxcclxuICB7IGtleTogXCJtb25vcG9saXN0XCIsIG1pblJhdGluZzogMjEwMCwgbWluV2luczogOTAsIHJhcml0eTogXCJsZWdlbmRhcnlcIiB9LFxyXG4gIHsga2V5OiBcImxlZ2VuZFwiLCBtaW5SYXRpbmc6IDIyNTAsIG1pbldpbnM6IDEyMCwgcmFyaXR5OiBcImxlZ2VuZGFyeVwiIH0sXHJcbiAgeyBrZXk6IFwiZW1wZXJvclwiLCBtaW5SYXRpbmc6IDI1MDAsIG1pbldpbnM6IDE2MCwgcmFyaXR5OiBcImxlZ2VuZGFyeVwiIH0sXHJcbl07XHJcblxyXG5leHBvcnQgY29uc3QgQk9BUkRfU0laRSA9IDQyO1xyXG5leHBvcnQgY29uc3QgQ0FTSU5PX01BWF9CRVQgPSA1MDAwMDA7XHJcbmV4cG9ydCBjb25zdCBKQUlMX1ZJU0lUX0ZFRSA9IDUwMDAwO1xyXG4vKiogQmFpbCB0byBsZWF2ZSBqYWlsIGVhcmx5LCBhbmQgdGhlIHByaWNlIG9uY2UgdGhlIGZyZWUgdHJpZXMgYXJlIHVzZWQgdXAuICovXHJcbmV4cG9ydCBjb25zdCBKQUlMX1JFTEVBU0VfRkVFID0gMjAwMDAwO1xyXG4vKiogVHVybnMgYSBqYWlsZWQgcGxheWVyIG1heSB0cnkgdG8gcm9sbCBhIGRvdWJsZSBmb3IgZnJlZS4gKi9cclxuZXhwb3J0IGNvbnN0IEpBSUxfRlJFRV9UUklFUyA9IDM7XHJcblxyXG4vKiogVGhlIGphaWxlZCBwbGF5ZXIgdXNlZCBldmVyeSBmcmVlIHRyeTogdGhlIG5leHQgdHVybiBzdGFydHMgd2l0aCBwYXlpbmcgYmFpbC4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIG11c3RQYXlKYWlsUmVsZWFzZShncDogU3RvcmVkR2FtZVBsYXllcik6IGJvb2xlYW4ge1xyXG4gIHJldHVybiBncC5pbkphaWwgJiYgZ3AuamFpbFR1cm5zID49IEpBSUxfRlJFRV9UUklFUztcclxufVxyXG5cclxuLyoqIFBheSB0aGUgYmFpbCAoY29uZmlybWVkIHdpdGggYSBidXR0b24pIGFuZCBsZWF2ZSBqYWlsOyB0aGUgcGxheWVyIHRoZW4gcm9sbHMgYXMgdXN1YWwuICovXHJcbmV4cG9ydCBmdW5jdGlvbiBwYXlKYWlsUmVsZWFzZShzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBncDogU3RvcmVkR2FtZVBsYXllcik6IHsgb2s6IGJvb2xlYW47IGVycm9yPzogc3RyaW5nIH0ge1xyXG4gIGlmIChzdGF0ZS5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCAhPT0gZ3AuaWQgfHwgc3RhdGUudHVyblBoYXNlICE9PSBcInJvbGxcIikge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MTJcdTA0MzhcdTA0MzlcdTA0NDJcdTA0MzggXHUwNDM3IFx1MDQzMidcdTA0NEZcdTA0MzdcdTA0M0RcdTA0MzhcdTA0NDZcdTA0NTYgXHUwNDNDXHUwNDNFXHUwNDM2XHUwNDNEXHUwNDMwIFx1MDQzRFx1MDQzMCBcdTA0M0ZcdTA0M0VcdTA0NDdcdTA0MzBcdTA0NDJcdTA0M0FcdTA0NDMgXHUwNDQxXHUwNDMyXHUwNDNFXHUwNDMzXHUwNDNFIFx1MDQ0NVx1MDQzRVx1MDQzNFx1MDQ0M1wiIH07XHJcbiAgfVxyXG4gIGlmICghZ3AuaW5KYWlsKSByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlx1MDQxMlx1MDQzOCBcdTA0M0RcdTA0MzUgXHUwNDQzIFx1MDQzMidcdTA0NEZcdTA0MzdcdTA0M0RcdTA0MzhcdTA0NDZcdTA0NTZcIiB9O1xyXG4gIGlmICghc3BlbmRDYXNoKGdwLCBKQUlMX1JFTEVBU0VfRkVFKSkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogYFx1MDQxRlx1MDQzRVx1MDQ0Mlx1MDQ0MFx1MDQ1Nlx1MDQzMVx1MDQzRFx1MDQzRSAke2ZtdFVzZChKQUlMX1JFTEVBU0VfRkVFKX0uIFx1MDQxMlx1MDQ1Nlx1MDQzN1x1MDQ0Q1x1MDQzQ1x1MDQ1Nlx1MDQ0Mlx1MDQ0QyBcdTA0M0FcdTA0NDBcdTA0MzVcdTA0MzRcdTA0MzhcdTA0NDIgXHUwNDMwXHUwNDMxXHUwNDNFIFx1MDQzN1x1MDQzMFx1MDQzQVx1MDQzQlx1MDQzMFx1MDQzNFx1MDQ1Nlx1MDQ0Mlx1MDQ0QyBcdTA0MzBcdTA0M0FcdTA0NDJcdTA0MzhcdTA0MzJcdTA0MzguYCB9O1xyXG4gIH1cclxuICBncC5pbkphaWwgPSBmYWxzZTtcclxuICBncC5qYWlsVHVybnMgPSAwO1xyXG4gIGFkZExvZyhzdGF0ZSwgXCJldmVudFwiLCBgJHtncC51c2VybmFtZX0gXHUwNDQxXHUwNDNGXHUwNDNCXHUwNDMwXHUwNDQ3XHUwNDQzXHUwNDU0ICR7Zm10VXNkKEpBSUxfUkVMRUFTRV9GRUUpfSBcdTA0NTYgXHUwNDMyXHUwNDM4XHUwNDQ1XHUwNDNFXHUwNDM0XHUwNDM4XHUwNDQyXHUwNDRDIFx1MDQzNyBcdTA0MzInXHUwNDRGXHUwNDM3XHUwNDNEXHUwNDM4XHUwNDQ2XHUwNDU2LmApO1xyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuY29uc3QgSkFDS1BPVF9SRU5UX1NIQVJFID0gMC4xO1xyXG5leHBvcnQgdHlwZSBDYXNpbm9Db2xvciA9IFwicmVkXCIgfCBcImJsYWNrXCIgfCBcImdyZWVuXCI7XHJcblxyXG5jb25zdCBUSUxFX0xBQkVMU19VSzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcclxuICB0aWxlX2dvOiBcIlx1MDQyMVx1MDQ0Mlx1MDQzMFx1MDQ0MFx1MDQ0MlwiLFxyXG4gIHRpbGVfcGl6emVyaWE6IFwiXHUwNDFGXHUwNDU2XHUwNDQ2XHUwNDM1XHUwNDQwXHUwNDU2XHUwNDRGXCIsXHJcbiAgdGlsZV90YXhfMTogXCJcdTA0MUZcdTA0M0VcdTA0MzRcdTA0MzBcdTA0NDJcdTA0M0VcdTA0M0FcIixcclxuICB0aWxlX2J1cmdlcnM6IFwiXHUwNDExXHUwNDQzXHUwNDQwXHUwNDMzXHUwNDM1XHUwNDQwXHUwNDNEXHUwNDMwXCIsXHJcbiAgdGlsZV9wYW5jYWtlczogXCJcdTA0MUNcdTA0M0JcdTA0MzhcdTA0M0RcdTA0NDZcdTA0MzVcdTA0MzJcdTA0MzBcIixcclxuICB0aWxlX3NraXA6IFwiXHUwNDFGXHUwNDQwXHUwNDNFXHUwNDNGXHUwNDQzXHUwNDQxXHUwNDNBXCIsXHJcbiAgdGlsZV9ndWlsZF8xOiBcIlx1MDQxQlx1MDQzOFx1MDQzMlx1MDQzMFx1MDQ0MFx1MDQzRFx1MDQzMCBcdTA0MzNcdTA0NTZcdTA0M0JcdTA0NENcdTA0MzRcdTA0NTZcdTA0NEZcIixcclxuICB0aWxlX2F0ZWxpZXI6IFwiXHUwNDEwXHUwNDQyXHUwNDM1XHUwNDNCXHUwNDRDXHUwNDU0XCIsXHJcbiAgdGlsZV9oYXRzaG9wOiBcIlx1MDQxQVx1MDQzMFx1MDQzRlx1MDQzNVx1MDQzQlx1MDQ0RVx1MDQ0OFx1MDQzRFx1MDQzMFwiLFxyXG4gIHRpbGVfZXZlbnRfMTogXCJcdTA0MUZcdTA0M0VcdTA0MzRcdTA0NTZcdTA0NEZcIixcclxuICB0aWxlX3Nob2VzOiBcIlx1MDQxMlx1MDQzN1x1MDQ0M1x1MDQ0Mlx1MDQ0Mlx1MDQ1NFx1MDQzMlx1MDQzOFx1MDQzOSBcdTA0NDZcdTA0MzVcdTA0NDVcIixcclxuICB0aWxlX2Jha2VyeTogXCJcdTA0MUFcdTA0M0VcdTA0M0RcdTA0MzRcdTA0MzhcdTA0NDJcdTA0MzVcdTA0NDBcdTA0NDFcdTA0NENcdTA0M0FcdTA0MzBcIixcclxuICB0aWxlX2ljZWNyZWFtOiBcIlx1MDQxQVx1MDQzMFx1MDQ0NFx1MDQzNS1cdTA0M0NcdTA0M0VcdTA0NDBcdTA0M0VcdTA0MzdcdTA0MzhcdTA0MzJcdTA0M0VcIixcclxuICB0aWxlX2phaWw6IFwiXHUwNDEyJ1x1MDQ0Rlx1MDQzN1x1MDQzRFx1MDQzOFx1MDQ0Nlx1MDQ0RlwiLFxyXG4gIHRpbGVfYm9va3N0b3JlOiBcIlx1MDQxQVx1MDQzRFx1MDQzOFx1MDQzM1x1MDQzMFx1MDQ0MFx1MDQzRFx1MDQ0RlwiLFxyXG4gIHRpbGVfZmxvd2VyczogXCJcdTA0MUFcdTA0MzJcdTA0NTZcdTA0NDJcdTA0M0FcdTA0M0VcdTA0MzJcdTA0MzhcdTA0MzkgXHUwNDQxXHUwNDMwXHUwNDNCXHUwNDNFXHUwNDNEXCIsXHJcbiAgdGlsZV9wZXRzaG9wOiBcIlx1MDQxN1x1MDQzRVx1MDQzRVx1MDQzQ1x1MDQzMFx1MDQzM1x1MDQzMFx1MDQzN1x1MDQzOFx1MDQzRFwiLFxyXG4gIHRpbGVfZ3VpbGRfMjogXCJcdTA0MjVcdTA0M0JcdTA0NTZcdTA0MzFcdTA0M0RcdTA0MzAgXHUwNDMzXHUwNDU2XHUwNDNCXHUwNDRDXHUwNDM0XHUwNDU2XHUwNDRGXCIsXHJcbiAgdGlsZV9wb3N0OiBcIlx1MDQxRlx1MDQzRVx1MDQ0OFx1MDQ0Mlx1MDQzRVx1MDQzMlx1MDQzMCBcdTA0NDFcdTA0M0JcdTA0NDNcdTA0MzZcdTA0MzFcdTA0MzBcIixcclxuICB0aWxlX2V2ZW50XzI6IFwiXHUwNDFGXHUwNDNFXHUwNDM0XHUwNDU2XHUwNDRGXCIsXHJcbiAgdGlsZV9jb3VyaWVyOiBcIlx1MDQxQVx1MDQ0M1x1MDQ0MCdcdTA0NTRcdTA0NDBcdTA0NDFcdTA0NENcdTA0M0FcdTA0MzAgXHUwNDQxXHUwNDNCXHUwNDQzXHUwNDM2XHUwNDMxXHUwNDMwXCIsXHJcbiAgdGlsZV9jYXNpbm86IFwiXHUwNDFBXHUwNDMwXHUwNDM3XHUwNDM4XHUwNDNEXHUwNDNFXCIsXHJcbiAgdGlsZV9jaW5lbWE6IFwiXHUwNDFBXHUwNDU2XHUwNDNEXHUwNDNFXHUwNDQyXHUwNDM1XHUwNDMwXHUwNDQyXHUwNDQwXCIsXHJcbiAgdGlsZV90YXhfMjogXCJcdTA0MUZcdTA0M0VcdTA0MzRcdTA0MzBcdTA0NDJcdTA0M0VcdTA0M0FcIixcclxuICB0aWxlX2Jvd2xpbmc6IFwiXHUwNDExXHUwNDNFXHUwNDQzXHUwNDNCXHUwNDU2XHUwNDNEXHUwNDMzLVx1MDQzQVx1MDQzQlx1MDQ0M1x1MDQzMVwiLFxyXG4gIHRpbGVfZXNwb3J0czogXCJcdTA0MUFcdTA0NTZcdTA0MzFcdTA0MzVcdTA0NDBcdTA0MzBcdTA0NDBcdTA0MzVcdTA0M0RcdTA0MzBcIixcclxuICB0aWxlX2JhY2s6IFwiXHUwNDFEXHUwNDMwXHUwNDM3XHUwNDMwXHUwNDM0XCIsXHJcbiAgdGlsZV9ndWlsZF8zOiBcIlx1MDQxMFx1MDQzM1x1MDQ0MFx1MDQzRSBcdTA0MzNcdTA0NTZcdTA0M0JcdTA0NENcdTA0MzRcdTA0NTZcdTA0NEZcIixcclxuICB0aWxlX2NvbmNyZXRlOiBcIlx1MDQxMVx1MDQzNVx1MDQ0Mlx1MDQzRVx1MDQzRFx1MDQzRFx1MDQzOFx1MDQzOSBcdTA0MzdcdTA0MzBcdTA0MzJcdTA0M0VcdTA0MzRcIixcclxuICB0aWxlX2ZvdW5kcnk6IFwiXHUwNDFCXHUwNDM4XHUwNDMyXHUwNDMwXHUwNDQwXHUwNDNEXHUwNDM4XHUwNDM5IFx1MDQ0Nlx1MDQzNVx1MDQ0NVwiLFxyXG4gIHRpbGVfZXZlbnRfMzogXCJcdTA0MUZcdTA0M0VcdTA0MzRcdTA0NTZcdTA0NEZcIixcclxuICB0aWxlX3JvbGxpbmdfbWlsbDogXCJcdTA0MUZcdTA0NDBcdTA0M0VcdTA0M0FcdTA0MzBcdTA0NDJcdTA0M0RcdTA0MzhcdTA0MzkgXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDNEXCIsXHJcbiAgdGlsZV9ob3RlbDogXCJcdTA0MTNcdTA0NDBcdTA0MzBcdTA0M0RcdTA0MzQtXHUwNDMzXHUwNDNFXHUwNDQyXHUwNDM1XHUwNDNCXHUwNDRDXCIsXHJcbiAgdGlsZV9yZXN0YXVyYW50OiBcIlx1MDQyMFx1MDQzNVx1MDQ0MVx1MDQ0Mlx1MDQzRVx1MDQ0MFx1MDQzMFx1MDQzRC1cdTA0M0JcdTA0NEVcdTA0M0FcdTA0NDFcIixcclxuICB0aWxlX3ZhY2F0aW9uOiBcIlx1MDQxMlx1MDQ1Nlx1MDQzNFx1MDQzRlx1MDQ0M1x1MDQ0MVx1MDQ0Mlx1MDQzQVx1MDQzMFwiLFxyXG4gIHRpbGVfcm9ib3RpY3M6IFwiXHUwNDIwXHUwNDNFXHUwNDMxXHUwNDNFXHUwNDQyXHUwNDNFXHUwNDQyXHUwNDM1XHUwNDQ1XHUwNDNEXHUwNDU2XHUwNDNBXHUwNDMwXCIsXHJcbiAgdGlsZV9taWNyb2NoaXBzOiBcIlx1MDQxQ1x1MDQ1Nlx1MDQzQVx1MDQ0MFx1MDQzRVx1MDQ0N1x1MDQ1Nlx1MDQzRlx1MDQzOFwiLFxyXG4gIHRpbGVfcXVhbnR1bTogXCJcdTA0MUFcdTA0MzJcdTA0MzBcdTA0M0RcdTA0NDJcdTA0M0VcdTA0MzJcdTA0MzAgXHUwNDNCXHUwNDMwXHUwNDMxXHUwNDNFXHUwNDQwXHUwNDMwXHUwNDQyXHUwNDNFXHUwNDQwXHUwNDU2XHUwNDRGXCIsXHJcbiAgdGlsZV9ndWlsZF80OiBcIlx1MDQxQ1x1MDQzRVx1MDQ0MFx1MDQ0MVx1MDQ0Q1x1MDQzQVx1MDQzMCBcdTA0MzNcdTA0NTZcdTA0M0JcdTA0NENcdTA0MzRcdTA0NTZcdTA0NEZcIixcclxuICB0aWxlX2F1Y3Rpb25faG91c2U6IFwiXHUwNDEwXHUwNDQzXHUwNDNBXHUwNDQ2XHUwNDU2XHUwNDNFXHUwNDNEXHUwNDNEXHUwNDM4XHUwNDM5IFx1MDQzNFx1MDQ1Nlx1MDQzQ1wiLFxyXG4gIHRpbGVfdGF4XzM6IFwiXHUwNDFGXHUwNDNFXHUwNDM0XHUwNDMwXHUwNDQyXHUwNDNFXHUwNDNBXCIsXHJcbiAgdGlsZV9hbnRpcXVlczogXCJcdTA0MTBcdTA0M0RcdTA0NDJcdTA0MzhcdTA0M0FcdTA0MzJcdTA0MzBcdTA0NDBcdTA0NTZcdTA0MzBcdTA0NDJcIixcclxuICB0aWxlX3Byb3BlcnR5X2dhbWJsZTogXCJcdTA0MTZcdTA0MzVcdTA0NDBcdTA0MzVcdTA0MzEgXHUwNDNEXHUwNDM1XHUwNDQwXHUwNDQzXHUwNDQ1XHUwNDNFXHUwNDNDXHUwNDNFXHUwNDQxXHUwNDQyXHUwNDU2XCIsXHJcbiAgdGlsZV9qYWNrcG90OiBcIlx1MDQxNFx1MDQzNlx1MDQzNVx1MDQzQVx1MDQzRlx1MDQzRVx1MDQ0MlwiLFxyXG59O1xyXG5cclxuZnVuY3Rpb24gdGlsZUxhYmVsKHRpbGU6IFN0b3JlZEJvYXJkVGlsZSB8IHVuZGVmaW5lZCk6IHN0cmluZyB7XHJcbiAgcmV0dXJuIHRpbGUgPyBUSUxFX0xBQkVMU19VS1t0aWxlLmtleV0gPz8gdGlsZS5rZXkgOiBcIlx1MDQzRFx1MDQzNVx1MDQzMlx1MDQ1Nlx1MDQzNFx1MDQzRVx1MDQzQ1x1MDQzMCBcdTA0M0FcdTA0M0JcdTA0NTZcdTA0NDJcdTA0MzhcdTA0M0RcdTA0M0FcdTA0MzBcIjtcclxufVxyXG5cclxuLyoqXHJcbiAqIEV4YWN0IDQyLXRpbGUgUmVudG9yaWEgYm9hcmQgKDE0eDkgd2lkZXNjcmVlbiBwZXJpbWV0ZXIpOlxyXG4gKiBUb3A6IDAgKFN0YXJ0KSAuLiAxMyAoSmFpbClcclxuICogUmlnaHQ6IDE0IC4uIDIwLCAyMSAoQ2FzaW5vKVxyXG4gKiBCb3R0b206IDIyIC4uIDMzLCAzNCAoVmFjYXRpb24pXHJcbiAqIExlZnQ6IDM1IC4uIDQxXHJcbiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlSW5pdGlhbEJvYXJkKCk6IFN0b3JlZEJvYXJkVGlsZVtdIHtcclxuICBjb25zdCBkZWZzOiBBcnJheTxPbWl0PFN0b3JlZEJvYXJkVGlsZSwgXCJvd25lclBsYXllcklkXCIgfCBcImhvdXNlc1wiIHwgXCJpc01vcnRnYWdlZFwiPj4gPSBbXHJcbiAgICAvLyBUT1AgUk9XICgwLi4xMylcclxuICAgIHsgaW5kZXg6IDAsIGtleTogXCJ0aWxlX2dvXCIsIHR5cGU6IFwiZ29cIiwgY29sb3JHcm91cDogXCJzcGVjaWFsXCIsIHByaWNlOiAwLCBiYXNlUmVudDogMCwgaG91c2VDb3N0OiAwIH0sXHJcbiAgICB7IGluZGV4OiAxLCBrZXk6IFwidGlsZV9waXp6ZXJpYVwiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwiZmFzdGZvb2RcIiwgcHJpY2U6IDEwMDAwMCwgYmFzZVJlbnQ6IDYwMDAsIGhvdXNlQ29zdDogOTAwMDAgfSxcclxuICAgIHsgaW5kZXg6IDIsIGtleTogXCJ0aWxlX3RheF8xXCIsIHR5cGU6IFwidGF4XCIsIGNvbG9yR3JvdXA6IFwic3BlY2lhbFwiLCBwcmljZTogMTAwMDAwLCBiYXNlUmVudDogMTAwMDAwLCBob3VzZUNvc3Q6IDAgfSxcclxuICAgIHsgaW5kZXg6IDMsIGtleTogXCJ0aWxlX2J1cmdlcnNcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImZhc3Rmb29kXCIsIHByaWNlOiAxMDAwMDAsIGJhc2VSZW50OiA2MDAwLCBob3VzZUNvc3Q6IDkwMDAwIH0sXHJcbiAgICB7IGluZGV4OiA0LCBrZXk6IFwidGlsZV9wYW5jYWtlc1wiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwiZmFzdGZvb2RcIiwgcHJpY2U6IDEwMDAwMCwgYmFzZVJlbnQ6IDYwMDAsIGhvdXNlQ29zdDogOTAwMDAgfSxcclxuICAgIHsgaW5kZXg6IDUsIGtleTogXCJ0aWxlX3NraXBcIiwgdHlwZTogXCJza2lwXCIsIGNvbG9yR3JvdXA6IFwic3BlY2lhbFwiLCBwcmljZTogMCwgYmFzZVJlbnQ6IDAsIGhvdXNlQ29zdDogMCB9LFxyXG4gICAgeyBpbmRleDogNiwga2V5OiBcInRpbGVfZ3VpbGRfMVwiLCB0eXBlOiBcInJhaWxyb2FkXCIsIGNvbG9yR3JvdXA6IFwiZ3VpbGRcIiwgcHJpY2U6IDI1MDAwMCwgYmFzZVJlbnQ6IDI1MDAwLCBob3VzZUNvc3Q6IDAgfSxcclxuICAgIHsgaW5kZXg6IDcsIGtleTogXCJ0aWxlX2F0ZWxpZXJcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImZhc2hpb25cIiwgcHJpY2U6IDEzMDAwMCwgYmFzZVJlbnQ6IDgwMDAsIGhvdXNlQ29zdDogMTE3MDAwIH0sXHJcbiAgICB7IGluZGV4OiA4LCBrZXk6IFwidGlsZV9oYXRzaG9wXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJmYXNoaW9uXCIsIHByaWNlOiAxMzAwMDAsIGJhc2VSZW50OiA4MDAwLCBob3VzZUNvc3Q6IDExNzAwMCB9LFxyXG4gICAgeyBpbmRleDogOSwga2V5OiBcInRpbGVfZXZlbnRfMVwiLCB0eXBlOiBcImV2ZW50XCIsIGNvbG9yR3JvdXA6IFwic3BlY2lhbFwiLCBwcmljZTogMCwgYmFzZVJlbnQ6IDAsIGhvdXNlQ29zdDogMCB9LFxyXG4gICAgeyBpbmRleDogMTAsIGtleTogXCJ0aWxlX3Nob2VzXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJmYXNoaW9uXCIsIHByaWNlOiAxMzAwMDAsIGJhc2VSZW50OiA4MDAwLCBob3VzZUNvc3Q6IDExNzAwMCB9LFxyXG4gICAgeyBpbmRleDogMTEsIGtleTogXCJ0aWxlX2Jha2VyeVwiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwic3dlZXRzXCIsIHByaWNlOiAxNTAwMDAsIGJhc2VSZW50OiA5MDAwLCBob3VzZUNvc3Q6IDEzNTAwMCB9LFxyXG4gICAgeyBpbmRleDogMTIsIGtleTogXCJ0aWxlX2ljZWNyZWFtXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJzd2VldHNcIiwgcHJpY2U6IDE1MDAwMCwgYmFzZVJlbnQ6IDkwMDAsIGhvdXNlQ29zdDogMTM1MDAwIH0sXHJcbiAgICB7IGluZGV4OiAxMywga2V5OiBcInRpbGVfamFpbFwiLCB0eXBlOiBcImphaWxcIiwgY29sb3JHcm91cDogXCJzcGVjaWFsXCIsIHByaWNlOiAwLCBiYXNlUmVudDogMCwgaG91c2VDb3N0OiAwIH0sXHJcblxyXG4gICAgLy8gUklHSFQgQ09MVU1OICgxNC4uMjApXHJcbiAgICB7IGluZGV4OiAxNCwga2V5OiBcInRpbGVfYm9va3N0b3JlXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJyZXRhaWxcIiwgcHJpY2U6IDE4MDAwMCwgYmFzZVJlbnQ6IDExMDAwLCBob3VzZUNvc3Q6IDE2MjAwMCB9LFxyXG4gICAgeyBpbmRleDogMTUsIGtleTogXCJ0aWxlX2Zsb3dlcnNcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcInJldGFpbFwiLCBwcmljZTogMTgwMDAwLCBiYXNlUmVudDogMTEwMDAsIGhvdXNlQ29zdDogMTYyMDAwIH0sXHJcbiAgICB7IGluZGV4OiAxNiwga2V5OiBcInRpbGVfcGV0c2hvcFwiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwicmV0YWlsXCIsIHByaWNlOiAxODAwMDAsIGJhc2VSZW50OiAxMTAwMCwgaG91c2VDb3N0OiAxNjIwMDAgfSxcclxuICAgIHsgaW5kZXg6IDE3LCBrZXk6IFwidGlsZV9ndWlsZF8yXCIsIHR5cGU6IFwicmFpbHJvYWRcIiwgY29sb3JHcm91cDogXCJndWlsZFwiLCBwcmljZTogMjUwMDAwLCBiYXNlUmVudDogMjUwMDAsIGhvdXNlQ29zdDogMCB9LFxyXG4gICAgeyBpbmRleDogMTgsIGtleTogXCJ0aWxlX3Bvc3RcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImxvZ2lzdGljc1wiLCBwcmljZTogMjYwMDAwLCBiYXNlUmVudDogMTYwMDAsIGhvdXNlQ29zdDogMjM0MDAwIH0sXHJcbiAgICB7IGluZGV4OiAxOSwga2V5OiBcInRpbGVfZXZlbnRfMlwiLCB0eXBlOiBcImV2ZW50XCIsIGNvbG9yR3JvdXA6IFwic3BlY2lhbFwiLCBwcmljZTogMCwgYmFzZVJlbnQ6IDAsIGhvdXNlQ29zdDogMCB9LFxyXG4gICAgeyBpbmRleDogMjAsIGtleTogXCJ0aWxlX2NvdXJpZXJcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImxvZ2lzdGljc1wiLCBwcmljZTogMjYwMDAwLCBiYXNlUmVudDogMTYwMDAsIGhvdXNlQ29zdDogMjM0MDAwIH0sXHJcblxyXG4gICAgLy8gQk9UVE9NLVJJR0hUIENPUk5FUiAoMjEpICYgQk9UVE9NIFJPVyAoMjIuLjMzKVxyXG4gICAgeyBpbmRleDogMjEsIGtleTogXCJ0aWxlX2Nhc2lub1wiLCB0eXBlOiBcImNhc2lub1wiLCBjb2xvckdyb3VwOiBcInNwZWNpYWxcIiwgcHJpY2U6IDAsIGJhc2VSZW50OiAwLCBob3VzZUNvc3Q6IDAgfSxcclxuICAgIHsgaW5kZXg6IDIyLCBrZXk6IFwidGlsZV9jaW5lbWFcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImVudGVydGFpbm1lbnRcIiwgcHJpY2U6IDMyMDAwMCwgYmFzZVJlbnQ6IDE5MDAwLCBob3VzZUNvc3Q6IDI4ODAwMCB9LFxyXG4gICAgeyBpbmRleDogMjMsIGtleTogXCJ0aWxlX3RheF8yXCIsIHR5cGU6IFwidGF4XCIsIGNvbG9yR3JvdXA6IFwic3BlY2lhbFwiLCBwcmljZTogMTUwMDAwLCBiYXNlUmVudDogMTUwMDAwLCBob3VzZUNvc3Q6IDAgfSxcclxuICAgIHsgaW5kZXg6IDI0LCBrZXk6IFwidGlsZV9ib3dsaW5nXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJlbnRlcnRhaW5tZW50XCIsIHByaWNlOiAzMjAwMDAsIGJhc2VSZW50OiAxOTAwMCwgaG91c2VDb3N0OiAyODgwMDAgfSxcclxuICAgIHsgaW5kZXg6IDI1LCBrZXk6IFwidGlsZV9lc3BvcnRzXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJlbnRlcnRhaW5tZW50XCIsIHByaWNlOiAzMjAwMDAsIGJhc2VSZW50OiAxOTAwMCwgaG91c2VDb3N0OiAyODgwMDAgfSxcclxuICAgIHsgaW5kZXg6IDI2LCBrZXk6IFwidGlsZV9iYWNrXCIsIHR5cGU6IFwiYmFja1wiLCBjb2xvckdyb3VwOiBcInNwZWNpYWxcIiwgcHJpY2U6IDAsIGJhc2VSZW50OiAwLCBob3VzZUNvc3Q6IDAgfSxcclxuICAgIHsgaW5kZXg6IDI3LCBrZXk6IFwidGlsZV9ndWlsZF8zXCIsIHR5cGU6IFwicmFpbHJvYWRcIiwgY29sb3JHcm91cDogXCJndWlsZFwiLCBwcmljZTogMjUwMDAwLCBiYXNlUmVudDogMjUwMDAsIGhvdXNlQ29zdDogMCB9LFxyXG4gICAgeyBpbmRleDogMjgsIGtleTogXCJ0aWxlX2NvbmNyZXRlXCIsIHR5cGU6IFwicHJvcGVydHlcIiwgY29sb3JHcm91cDogXCJpbmR1c3RyeVwiLCBwcmljZTogMzUwMDAwLCBiYXNlUmVudDogMjEwMDAsIGhvdXNlQ29zdDogMzE1MDAwIH0sXHJcbiAgICB7IGluZGV4OiAyOSwga2V5OiBcInRpbGVfZm91bmRyeVwiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwiaW5kdXN0cnlcIiwgcHJpY2U6IDM1MDAwMCwgYmFzZVJlbnQ6IDIxMDAwLCBob3VzZUNvc3Q6IDMxNTAwMCB9LFxyXG4gICAgeyBpbmRleDogMzAsIGtleTogXCJ0aWxlX2V2ZW50XzNcIiwgdHlwZTogXCJldmVudFwiLCBjb2xvckdyb3VwOiBcInNwZWNpYWxcIiwgcHJpY2U6IDAsIGJhc2VSZW50OiAwLCBob3VzZUNvc3Q6IDAgfSxcclxuICAgIHsgaW5kZXg6IDMxLCBrZXk6IFwidGlsZV9yb2xsaW5nX21pbGxcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImluZHVzdHJ5XCIsIHByaWNlOiAzNTAwMDAsIGJhc2VSZW50OiAyMTAwMCwgaG91c2VDb3N0OiAzMTUwMDAgfSxcclxuICAgIHsgaW5kZXg6IDMyLCBrZXk6IFwidGlsZV9ob3RlbFwiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwiaG9zcGl0YWxpdHlcIiwgcHJpY2U6IDQwMDAwMCwgYmFzZVJlbnQ6IDI0MDAwLCBob3VzZUNvc3Q6IDM2MDAwMCB9LFxyXG4gICAgeyBpbmRleDogMzMsIGtleTogXCJ0aWxlX3Jlc3RhdXJhbnRcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImhvc3BpdGFsaXR5XCIsIHByaWNlOiA0MDAwMDAsIGJhc2VSZW50OiAyNDAwMCwgaG91c2VDb3N0OiAzNjAwMDAgfSxcclxuXHJcbiAgICAvLyBCT1RUT00tTEVGVCBDT1JORVIgKDM0KSAmIExFRlQgQ09MVU1OICgzNS4uNDEpXHJcbiAgICB7IGluZGV4OiAzNCwga2V5OiBcInRpbGVfdmFjYXRpb25cIiwgdHlwZTogXCJmcmVlX3BhcmtpbmdcIiwgY29sb3JHcm91cDogXCJzcGVjaWFsXCIsIHByaWNlOiAwLCBiYXNlUmVudDogMCwgaG91c2VDb3N0OiAwIH0sXHJcbiAgICB7IGluZGV4OiAzNSwga2V5OiBcInRpbGVfcm9ib3RpY3NcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcInRlY2hcIiwgcHJpY2U6IDQ1MDAwMCwgYmFzZVJlbnQ6IDI3MDAwLCBob3VzZUNvc3Q6IDQwNTAwMCB9LFxyXG4gICAgeyBpbmRleDogMzYsIGtleTogXCJ0aWxlX21pY3JvY2hpcHNcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcInRlY2hcIiwgcHJpY2U6IDQ1MDAwMCwgYmFzZVJlbnQ6IDI3MDAwLCBob3VzZUNvc3Q6IDQwNTAwMCB9LFxyXG4gICAgeyBpbmRleDogMzcsIGtleTogXCJ0aWxlX3F1YW50dW1cIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcInRlY2hcIiwgcHJpY2U6IDQ1MDAwMCwgYmFzZVJlbnQ6IDI3MDAwLCBob3VzZUNvc3Q6IDQwNTAwMCB9LFxyXG4gICAgeyBpbmRleDogMzgsIGtleTogXCJ0aWxlX2d1aWxkXzRcIiwgdHlwZTogXCJyYWlscm9hZFwiLCBjb2xvckdyb3VwOiBcImd1aWxkXCIsIHByaWNlOiAyNTAwMDAsIGJhc2VSZW50OiAyNTAwMCwgaG91c2VDb3N0OiAwIH0sXHJcbiAgICB7IGluZGV4OiAzOSwga2V5OiBcInRpbGVfYXVjdGlvbl9ob3VzZVwiLCB0eXBlOiBcInByb3BlcnR5XCIsIGNvbG9yR3JvdXA6IFwibHV4dXJ5XCIsIHByaWNlOiA1NTAwMDAsIGJhc2VSZW50OiAzMzAwMCwgaG91c2VDb3N0OiA0OTUwMDAgfSxcclxuICAgIHsgaW5kZXg6IDQwLCBrZXk6IFwidGlsZV90YXhfM1wiLCB0eXBlOiBcInRheFwiLCBjb2xvckdyb3VwOiBcInNwZWNpYWxcIiwgcHJpY2U6IDIwMDAwMCwgYmFzZVJlbnQ6IDIwMDAwMCwgaG91c2VDb3N0OiAwIH0sXHJcbiAgICB7IGluZGV4OiA0MSwga2V5OiBcInRpbGVfYW50aXF1ZXNcIiwgdHlwZTogXCJwcm9wZXJ0eVwiLCBjb2xvckdyb3VwOiBcImx1eHVyeVwiLCBwcmljZTogNTUwMDAwLCBiYXNlUmVudDogMzMwMDAsIGhvdXNlQ29zdDogNDk1MDAwIH0sXHJcbiAgXTtcclxuXHJcbiAgcmV0dXJuIGRlZnMubWFwKChkKSA9PiAoe1xyXG4gICAgLi4uZCxcclxuICAgIG93bmVyUGxheWVySWQ6IG51bGwsXHJcbiAgICBob3VzZXM6IDAsXHJcbiAgICBpc01vcnRnYWdlZDogZmFsc2UsXHJcbiAgfSkpO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlUHJvcGVydHlHYW1ibGVCb2FyZCgpOiBTdG9yZWRCb2FyZFRpbGVbXSB7XHJcbiAgcmV0dXJuIGNyZWF0ZUluaXRpYWxCb2FyZCgpLm1hcCgodGlsZSkgPT4ge1xyXG4gICAgaWYgKHRpbGUudHlwZSA9PT0gXCJ0YXhcIikge1xyXG4gICAgICByZXR1cm4geyAuLi50aWxlLCBrZXk6IFwidGlsZV9wcm9wZXJ0eV9nYW1ibGVcIiwgdHlwZTogXCJwcm9wZXJ0eV9nYW1ibGVcIiB9O1xyXG4gICAgfVxyXG4gICAgaWYgKHRpbGUuaW5kZXggPT09IDM0ICYmIHRpbGUudHlwZSA9PT0gXCJmcmVlX3BhcmtpbmdcIikge1xyXG4gICAgICByZXR1cm4geyAuLi50aWxlLCBrZXk6IFwidGlsZV9qYWNrcG90XCIsIHR5cGU6IFwiamFja3BvdFwiIH07XHJcbiAgICB9XHJcbiAgICByZXR1cm4gW1wiZXZlbnRcIiwgXCJiYWNrXCIsIFwic2tpcFwiXS5pbmNsdWRlcyh0aWxlLnR5cGUpXHJcbiAgICAgID8geyAuLi50aWxlLCBrZXk6IFwidGlsZV9wcm9wZXJ0eV9nYW1ibGVcIiwgdHlwZTogXCJwcm9wZXJ0eV9nYW1ibGVcIiB9XHJcbiAgICAgIDogdGlsZTtcclxuICB9KTtcclxufVxyXG5cclxuZnVuY3Rpb24gZm10VXNkKG46IG51bWJlcik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGAke01hdGgucm91bmQobikudG9TdHJpbmcoKS5yZXBsYWNlKC9cXEIoPz0oXFxkezN9KSsoPyFcXGQpKS9nLCBcIiBcIil9JGA7XHJcbn1cclxuXHJcbi8qKiBNb25leSBmb3IgcGFzc2luZyBTdGFydCBpbiB0aGlzIHJvb20ncyBtb2RlLiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gc3RhcnRCb251cyhzdGF0ZTogU3RvcmVkUm9vbVN0YXRlKTogbnVtYmVyIHtcclxuICByZXR1cm4gc3RhdGUucnVsZXM/LnN0YXJ0Qm9udXMgPz8gMjAwMDAwO1xyXG59XHJcblxyXG4vKiogVGVtcGxlIGVmZmVjdDogYmxlc3NlZCBwbGF5ZXJzIGdldCAxNSUgbW9yZSBmcm9tIFN0YXJ0LCB0aGUgamFja3BvdCBhbmQgY2FzaW5vIHdpbnM7IGN1cnNlZCBwbGF5ZXJzIDE1JSBsZXNzLiAqL1xyXG5leHBvcnQgY29uc3QgVEVNUExFX0VGRkVDVF9QRVJDRU5UID0gMTU7XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gdGVtcGxlTXVsdGlwbGllcihncDogU3RvcmVkR2FtZVBsYXllciwgbm93ID0gRGF0ZS5ub3coKSk6IG51bWJlciB7XHJcbiAgY29uc3QgZWZmZWN0ID0gZ3AudGVtcGxlRWZmZWN0O1xyXG4gIGlmICghZWZmZWN0IHx8IGdwLmlzQm90IHx8ICEoRGF0ZS5wYXJzZShlZmZlY3QudW50aWwpID4gbm93KSkgcmV0dXJuIDE7XHJcbiAgcmV0dXJuIGVmZmVjdC5raW5kID09PSBcImJsZXNzaW5nXCIgPyAxICsgVEVNUExFX0VGRkVDVF9QRVJDRU5UIC8gMTAwIDogMSAtIFRFTVBMRV9FRkZFQ1RfUEVSQ0VOVCAvIDEwMDtcclxufVxyXG5cclxuLyoqIEFwcGxpZXMgdGhlIHRlbXBsZSBlZmZlY3QgdG8gYSBwYXlvdXQ7IHJldHVybnMgdGhlIGFtb3VudCBhbmQgYSBub3RlIGZvciB0aGUgZ2FtZSBsb2cgKFwiXCIgaWYgbm9uZSkuICovXHJcbmV4cG9ydCBmdW5jdGlvbiB0ZW1wbGVQYXlvdXQoZ3A6IFN0b3JlZEdhbWVQbGF5ZXIsIGFtb3VudDogbnVtYmVyKTogeyBhbW91bnQ6IG51bWJlcjsgbm90ZTogc3RyaW5nIH0ge1xyXG4gIGNvbnN0IG0gPSB0ZW1wbGVNdWx0aXBsaWVyKGdwKTtcclxuICBpZiAobSA9PT0gMSB8fCBhbW91bnQgPD0gMCkgcmV0dXJuIHsgYW1vdW50LCBub3RlOiBcIlwiIH07XHJcbiAgY29uc3QgYWRqdXN0ZWQgPSBNYXRoLnJvdW5kKGFtb3VudCAqIG0pO1xyXG4gIHJldHVybiB7XHJcbiAgICBhbW91bnQ6IGFkanVzdGVkLFxyXG4gICAgbm90ZTogbSA+IDEgPyBgIChcdTA0MzFcdTA0M0JcdTA0MzBcdTA0MzNcdTA0M0VcdTA0NDFcdTA0M0JcdTA0M0VcdTA0MzJcdTA0MzVcdTA0M0RcdTA0M0RcdTA0NEYgXHUwNDQ1XHUwNDQwXHUwNDMwXHUwNDNDXHUwNDQzICske1RFTVBMRV9FRkZFQ1RfUEVSQ0VOVH0lKWAgOiBgIChcdTA0M0ZcdTA0NDBcdTA0M0VcdTA0M0FcdTA0M0JcdTA0NEZcdTA0NDJcdTA0NDJcdTA0NEYgXHUwNDQ1XHUwNDQwXHUwNDMwXHUwNDNDXHUwNDQzIFx1MjIxMiR7VEVNUExFX0VGRkVDVF9QRVJDRU5UfSUpYCxcclxuICB9O1xyXG59XHJcblxyXG5mdW5jdGlvbiBhcHBseVByb3BlcnR5R2FtYmxlKHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsIGdwOiBTdG9yZWRHYW1lUGxheWVyKTogdm9pZCB7XHJcbiAgY29uc3QgYXNzZXRUeXBlcyA9IG5ldyBTZXQoW1wicHJvcGVydHlcIiwgXCJyYWlscm9hZFwiLCBcInV0aWxpdHlcIl0pO1xyXG4gIGNvbnN0IGFzc2V0cyA9IHN0YXRlLmJvYXJkLmZpbHRlcigodGlsZSkgPT4gYXNzZXRUeXBlcy5oYXModGlsZS50eXBlKSk7XHJcbiAgY29uc3Qgb3duQXNzZXRzID0gYXNzZXRzLmZpbHRlcigodGlsZSkgPT4gdGlsZS5vd25lclBsYXllcklkID09PSBncC5pZCk7XHJcbiAgY29uc3QgdW5vd25lZEFzc2V0cyA9IGFzc2V0cy5maWx0ZXIoKHRpbGUpID0+IHRpbGUub3duZXJQbGF5ZXJJZCA9PT0gbnVsbCk7XHJcbiAgY29uc3QgZWxpZ2libGVPcHBvbmVudElkcyA9IG5ldyBTZXQoXHJcbiAgICBzdGF0ZS5wbGF5ZXJzLmZpbHRlcigocGxheWVyKSA9PiBwbGF5ZXIuaWQgIT09IGdwLmlkICYmICFwbGF5ZXIuaXNCYW5rcnVwdCkubWFwKChwbGF5ZXIpID0+IHBsYXllci5pZCksXHJcbiAgKTtcclxuICBjb25zdCBvcHBvbmVudEFzc2V0cyA9IGFzc2V0cy5maWx0ZXIoKHRpbGUpID0+IHRpbGUub3duZXJQbGF5ZXJJZCAhPT0gbnVsbCAmJiBlbGlnaWJsZU9wcG9uZW50SWRzLmhhcyh0aWxlLm93bmVyUGxheWVySWQpKTtcclxuICBjb25zdCBwb3NzaWJsZU91dGNvbWVzOiBBcnJheTxcImxvc2VcIiB8IFwiZ2lmdFwiIHwgXCJzdGVhbFwiPiA9IFtdO1xyXG4gIGlmIChvd25Bc3NldHMubGVuZ3RoID4gMCkgcG9zc2libGVPdXRjb21lcy5wdXNoKFwibG9zZVwiKTtcclxuICBpZiAodW5vd25lZEFzc2V0cy5sZW5ndGggPiAwKSBwb3NzaWJsZU91dGNvbWVzLnB1c2goXCJnaWZ0XCIpO1xyXG4gIGlmIChvcHBvbmVudEFzc2V0cy5sZW5ndGggPiAwKSBwb3NzaWJsZU91dGNvbWVzLnB1c2goXCJzdGVhbFwiKTtcclxuXHJcbiAgaWYgKHBvc3NpYmxlT3V0Y29tZXMubGVuZ3RoID09PSAwKSB7XHJcbiAgICBhZGRMb2coc3RhdGUsIFwiZXZlbnRcIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQ0Mlx1MDQ0Rlx1MDQzM1x1MDQzRFx1MDQzNSBcdTAwQUJcdTA0MTZcdTA0NDBcdTA0MzVcdTA0MzFcdTA0NTZcdTA0MzkgXHUwNDNEXHUwNDM1XHUwNDQwXHUwNDQzXHUwNDQ1XHUwNDNFXHUwNDNDXHUwNDNFXHUwNDQxXHUwNDQyXHUwNDU2XHUwMEJCLCBcdTA0MzBcdTA0M0JcdTA0MzUgXHUwNDM0XHUwNDNFXHUwNDQxXHUwNDQyXHUwNDQzXHUwNDNGXHUwNDNEXHUwNDM4XHUwNDQ1IFx1MDQzQVx1MDQzQlx1MDQ1Nlx1MDQ0Mlx1MDQzOFx1MDQzRFx1MDQzRVx1MDQzQSBcdTA0NDNcdTA0MzZcdTA0MzUgXHUwNDNEXHUwNDM1XHUwNDNDXHUwNDMwXHUwNDU0LmApO1xyXG4gICAgcmV0dXJuO1xyXG4gIH1cclxuXHJcbiAgY29uc3Qgb3V0Y29tZSA9IHBvc3NpYmxlT3V0Y29tZXNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogcG9zc2libGVPdXRjb21lcy5sZW5ndGgpXTtcclxuICBpZiAob3V0Y29tZSA9PT0gXCJsb3NlXCIpIHtcclxuICAgIGNvbnN0IHRpbGUgPSBvd25Bc3NldHNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogb3duQXNzZXRzLmxlbmd0aCldO1xyXG4gICAgdGlsZS5vd25lclBsYXllcklkID0gbnVsbDtcclxuICAgIHRpbGUuaG91c2VzID0gMDtcclxuICAgIHRpbGUuaXNNb3J0Z2FnZWQgPSBmYWxzZTtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJldmVudFwiLCBgJHtncC51c2VybmFtZX0gXHUwNDM3XHUwNDMwIFx1MDQzNlx1MDQzNVx1MDQ0MFx1MDQzNVx1MDQzMVx1MDQzRVx1MDQzQyBcdTA0MzJcdTA0NDJcdTA0NDBcdTA0MzBcdTA0NDdcdTA0MzBcdTA0NTQgXHUwMEFCJHt0aWxlTGFiZWwodGlsZSl9XHUwMEJCLiBcdTA0MUFcdTA0M0JcdTA0NTZcdTA0NDJcdTA0MzhcdTA0M0RcdTA0M0FcdTA0MzAgXHUwNDNGXHUwNDNFXHUwNDMyXHUwNDM1XHUwNDQwXHUwNDQyXHUwNDMwXHUwNDU0XHUwNDQyXHUwNDRDXHUwNDQxXHUwNDRGIFx1MDQzMVx1MDQzMFx1MDQzRFx1MDQzQVx1MDQ0My5gKTtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIGlmIChvdXRjb21lID09PSBcImdpZnRcIikge1xyXG4gICAgY29uc3QgdGlsZSA9IHVub3duZWRBc3NldHNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogdW5vd25lZEFzc2V0cy5sZW5ndGgpXTtcclxuICAgIHRpbGUub3duZXJQbGF5ZXJJZCA9IGdwLmlkO1xyXG4gICAgYWRkTG9nKHN0YXRlLCBcImV2ZW50XCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0M0VcdTA0NDJcdTA0NDBcdTA0MzhcdTA0M0NcdTA0NDNcdTA0NTQgXHUwNDMyXHUwNDU2XHUwNDM0IFx1MDQzMVx1MDQzMFx1MDQzRFx1MDQzQVx1MDQ0MyBcdTA0MzIgXHUwNDNGXHUwNDNFXHUwNDM0XHUwNDMwXHUwNDQwXHUwNDQzXHUwNDNEXHUwNDNFXHUwNDNBIFx1MDBBQiR7dGlsZUxhYmVsKHRpbGUpfVx1MDBCQiFgKTtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIGNvbnN0IHRpbGUgPSBvcHBvbmVudEFzc2V0c1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBvcHBvbmVudEFzc2V0cy5sZW5ndGgpXTtcclxuICBjb25zdCBwcmV2aW91c093bmVyID0gc3RhdGUucGxheWVycy5maW5kKChwbGF5ZXIpID0+IHBsYXllci5pZCA9PT0gdGlsZS5vd25lclBsYXllcklkKTtcclxuICB0aWxlLm93bmVyUGxheWVySWQgPSBncC5pZDtcclxuICBhZGRMb2coXHJcbiAgICBzdGF0ZSxcclxuICAgIFwiZXZlbnRcIixcclxuICAgIGAke2dwLnVzZXJuYW1lfSBcdTA0MzdcdTA0MzAgXHUwNDM2XHUwNDM1XHUwNDQwXHUwNDM1XHUwNDMxXHUwNDNFXHUwNDNDIFx1MDQzN1x1MDQzMFx1MDQzMVx1MDQzOFx1MDQ0MFx1MDQzMFx1MDQ1NCBcdTAwQUIke3RpbGVMYWJlbCh0aWxlKX1cdTAwQkIgXHUwNDQzICR7cHJldmlvdXNPd25lcj8udXNlcm5hbWUgPz8gXCJcdTA0NDFcdTA0NDNcdTA0M0ZcdTA0MzVcdTA0NDBcdTA0M0RcdTA0MzhcdTA0M0FcdTA0MzBcIn0hYCxcclxuICApO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gYWRkTG9nKFxyXG4gIHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsXHJcbiAgdHlwZTogXCJyb2xsXCIgfCBcImJ1eVwiIHwgXCJyZW50XCIgfCBcImF1Y3Rpb25cIiB8IFwibG9hblwiIHwgXCJ0cmFkZVwiIHwgXCJldmVudFwiIHwgXCJzeXN0ZW1cIixcclxuICB0ZXh0OiBzdHJpbmcsXHJcbiAgZXZlbnRDYXJkPzogU3RvcmVkRXZlbnRDYXJkLFxyXG4pOiB2b2lkIHtcclxuICBzdGF0ZS5yZWNlbnRFdmVudHMudW5zaGlmdCh7XHJcbiAgICBpZDogc3RhdGUubmV4dExvZ0lkKyssXHJcbiAgICB0eXBlLFxyXG4gICAgdGV4dCxcclxuICAgIGNyZWF0ZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgLi4uKGV2ZW50Q2FyZCA/IHsgZXZlbnRDYXJkIH0gOiB7fSksXHJcbiAgfSk7XHJcbiAgaWYgKHN0YXRlLnJlY2VudEV2ZW50cy5sZW5ndGggPiA1MCkge1xyXG4gICAgc3RhdGUucmVjZW50RXZlbnRzID0gc3RhdGUucmVjZW50RXZlbnRzLnNsaWNlKDAsIDUwKTtcclxuICB9XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGNhbkJ1aWxkT25Mb3dlc3RHcm91cExldmVsKGJvYXJkOiBTdG9yZWRCb2FyZFRpbGVbXSwgdGlsZTogU3RvcmVkQm9hcmRUaWxlKTogYm9vbGVhbiB7XHJcbiAgY29uc3QgZ3JvdXAgPSBib2FyZC5maWx0ZXIoXHJcbiAgICAoY2FuZGlkYXRlKSA9PlxyXG4gICAgICBjYW5kaWRhdGUudHlwZSA9PT0gXCJwcm9wZXJ0eVwiICYmXHJcbiAgICAgIGNhbmRpZGF0ZS5jb2xvckdyb3VwID09PSB0aWxlLmNvbG9yR3JvdXAgJiZcclxuICAgICAgY2FuZGlkYXRlLm93bmVyUGxheWVySWQgPT09IHRpbGUub3duZXJQbGF5ZXJJZCxcclxuICApO1xyXG4gIHJldHVybiBncm91cC5sZW5ndGggPiAwICYmIHRpbGUuaG91c2VzID09PSBNYXRoLm1pbiguLi5ncm91cC5tYXAoKGNhbmRpZGF0ZSkgPT4gY2FuZGlkYXRlLmhvdXNlcykpO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gb3duc0Z1bGxDb2xvckdyb3VwKFxyXG4gIGJvYXJkOiBTdG9yZWRCb2FyZFRpbGVbXSxcclxuICBnYW1lUGxheWVySWQ6IG51bWJlcixcclxuICBjb2xvckdyb3VwOiBzdHJpbmcsXHJcbik6IGJvb2xlYW4ge1xyXG4gIGlmIChbXCJzcGVjaWFsXCIsIFwiZ3VpbGRcIiwgXCJyYWlscm9hZFwiLCBcInV0aWxpdHlcIl0uaW5jbHVkZXMoY29sb3JHcm91cCkpIHJldHVybiBmYWxzZTtcclxuICBjb25zdCBncm91cFRpbGVzID0gYm9hcmQuZmlsdGVyKCh0KSA9PiB0LmNvbG9yR3JvdXAgPT09IGNvbG9yR3JvdXApO1xyXG4gIHJldHVybiBncm91cFRpbGVzLmxlbmd0aCA+IDAgJiYgZ3JvdXBUaWxlcy5ldmVyeSgodCkgPT4gdC5vd25lclBsYXllcklkID09PSBnYW1lUGxheWVySWQgJiYgIXQuaXNNb3J0Z2FnZWQpO1xyXG59XHJcblxyXG4vKipcclxuICogRXhhY3QgUmVudG9yaWEgUmVudCBMYWRkZXIgKHZlcmlmaWVkIGZyb20gXHUwNDFDXHUwNDNCXHUwNDM4XHUwNDNEXHUwNDQ2XHUwNDM1XHUwNDMyXHUwNDMwIDEwMCAwMDAkIGNhcmQpOlxyXG4gKiAtIEJhc2UgcmVudDogNiAwMDAkICg2JSBvZiBwcmljZSlcclxuICogLSBNb25vcG9seSAoMCBicmFuY2hlcyk6IDJ4ID0gMTIgMDAwJFxyXG4gKiAtIExldmVsIDE6IDV4ID0gMzAgMDAwJFxyXG4gKiAtIExldmVsIDI6IDE1eCA9IDkwIDAwMCRcclxuICogLSBMZXZlbCAzOiA0NXggPSAyNzAgMDAwJFxyXG4gKiAtIExldmVsIDQ6IDkweCA9IDU0MCAwMDAkXHJcbiAqIC0gTGV2ZWwgNTogMTM1eCA9IDgxMCAwMDAkXHJcbiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gY2FsY3VsYXRlUmVudChcclxuICBib2FyZDogU3RvcmVkQm9hcmRUaWxlW10sXHJcbiAgdGlsZTogU3RvcmVkQm9hcmRUaWxlLFxyXG4gIF9kaWNlU3VtOiBudW1iZXIsXHJcbik6IG51bWJlciB7XHJcbiAgaWYgKHRpbGUub3duZXJQbGF5ZXJJZCA9PT0gbnVsbCB8fCB0aWxlLmlzTW9ydGdhZ2VkKSByZXR1cm4gMDtcclxuXHJcbiAgaWYgKHRpbGUudHlwZSA9PT0gXCJyYWlscm9hZFwiKSB7XHJcbiAgICBjb25zdCBvd25lZENvdW50ID0gYm9hcmQuZmlsdGVyKFxyXG4gICAgICAodCkgPT4gdC50eXBlID09PSBcInJhaWxyb2FkXCIgJiYgdC5vd25lclBsYXllcklkID09PSB0aWxlLm93bmVyUGxheWVySWQgJiYgIXQuaXNNb3J0Z2FnZWQsXHJcbiAgICApLmxlbmd0aDtcclxuICAgIHJldHVybiAyNTAwMCAqIE1hdGgucG93KDIsIE1hdGgubWF4KDAsIG93bmVkQ291bnQgLSAxKSk7XHJcbiAgfVxyXG5cclxuICBpZiAodGlsZS50eXBlID09PSBcInByb3BlcnR5XCIpIHtcclxuICAgIGlmICh0aWxlLmhvdXNlcyA+IDApIHtcclxuICAgICAgY29uc3QgbXVsdGlwbGllcnMgPSBbMiwgNSwgMTUsIDQ1LCA5MCwgMTM1XTtcclxuICAgICAgcmV0dXJuIHRpbGUuYmFzZVJlbnQgKiAobXVsdGlwbGllcnNbTWF0aC5taW4odGlsZS5ob3VzZXMsIDUpXSA/PyAxMzUpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgaXNNb25vcG9seSA9IG93bnNGdWxsQ29sb3JHcm91cChib2FyZCwgdGlsZS5vd25lclBsYXllcklkLCB0aWxlLmNvbG9yR3JvdXApO1xyXG4gICAgcmV0dXJuIGlzTW9ub3BvbHkgPyB0aWxlLmJhc2VSZW50ICogMiA6IHRpbGUuYmFzZVJlbnQ7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gMDtcclxufVxyXG5cclxuZXhwb3J0IHR5cGUgUGVuZGluZ0xhbmRpbmdDaGFyZ2UgPSB7XHJcbiAgdHlwZTogXCJyZW50XCIgfCBcInRheFwiO1xyXG4gIGFtb3VudDogbnVtYmVyO1xyXG4gIHJlY2lwaWVudFVzZXJuYW1lOiBzdHJpbmcgfCBudWxsO1xyXG59O1xyXG5cclxuZnVuY3Rpb24gc3BlbmRDYXNoKGdwOiBTdG9yZWRHYW1lUGxheWVyLCBhbW91bnQ6IG51bWJlcik6IGJvb2xlYW4ge1xyXG4gIGlmICghTnVtYmVyLmlzU2FmZUludGVnZXIoYW1vdW50KSB8fCBhbW91bnQgPCAwIHx8IGdwLmNhc2ggPCBhbW91bnQpIHJldHVybiBmYWxzZTtcclxuICBncC5jYXNoIC09IGFtb3VudDtcclxuICByZXR1cm4gdHJ1ZTtcclxufVxyXG5cclxuZnVuY3Rpb24gc3BlbmRBdmFpbGFibGVDYXNoKGdwOiBTdG9yZWRHYW1lUGxheWVyLCBhbW91bnQ6IG51bWJlcik6IG51bWJlciB7XHJcbiAgY29uc3QgcGFpZCA9IE1hdGgubWluKE1hdGgubWF4KDAsIGdwLmNhc2gpLCBNYXRoLm1heCgwLCBhbW91bnQpKTtcclxuICBncC5jYXNoID0gTWF0aC5tYXgoMCwgZ3AuY2FzaCAtIHBhaWQpO1xyXG4gIHJldHVybiBwYWlkO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gZ2V0UGVuZGluZ0xhbmRpbmdDaGFyZ2UoXHJcbiAgc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSxcclxuICBncDogU3RvcmVkR2FtZVBsYXllciB8IHVuZGVmaW5lZCxcclxuKTogUGVuZGluZ0xhbmRpbmdDaGFyZ2UgfCBudWxsIHtcclxuICBpZiAoIWdwIHx8IHN0YXRlLnR1cm5QaGFzZSAhPT0gXCJhY3Rpb25cIikgcmV0dXJuIG51bGw7XHJcbiAgY29uc3QgdGlsZSA9IHN0YXRlLmJvYXJkW2dwLnBvc2l0aW9uXTtcclxuICBpZiAoIXRpbGUpIHJldHVybiBudWxsO1xyXG4gIGlmICh0aWxlLnR5cGUgPT09IFwidGF4XCIpIHtcclxuICAgIHJldHVybiB7IHR5cGU6IFwidGF4XCIsIGFtb3VudDogdGlsZS5wcmljZSwgcmVjaXBpZW50VXNlcm5hbWU6IG51bGwgfTtcclxuICB9XHJcbiAgaWYgKFxyXG4gICAgW1wicHJvcGVydHlcIiwgXCJyYWlscm9hZFwiLCBcInV0aWxpdHlcIl0uaW5jbHVkZXModGlsZS50eXBlKSAmJlxyXG4gICAgdGlsZS5vd25lclBsYXllcklkICE9IG51bGwgJiZcclxuICAgIHRpbGUub3duZXJQbGF5ZXJJZCAhPT0gZ3AuaWQgJiZcclxuICAgICF0aWxlLmlzTW9ydGdhZ2VkXHJcbiAgKSB7XHJcbiAgICBjb25zdCBvd25lciA9IHN0YXRlLnBsYXllcnMuZmluZCgocGxheWVyKSA9PiBwbGF5ZXIuaWQgPT09IHRpbGUub3duZXJQbGF5ZXJJZCk7XHJcbiAgICBpZiAoIW93bmVyIHx8IG93bmVyLmlzQmFua3J1cHQpIHJldHVybiBudWxsO1xyXG4gICAgY29uc3QgYW1vdW50ID0gY2FsY3VsYXRlUmVudChzdGF0ZS5ib2FyZCwgdGlsZSwgc3RhdGUubGFzdERpY2UucmVkdWNlKChzdW0sIHZhbHVlKSA9PiBzdW0gKyB2YWx1ZSwgMCkpO1xyXG4gICAgcmV0dXJuIGFtb3VudCA+IDAgPyB7IHR5cGU6IFwicmVudFwiLCBhbW91bnQsIHJlY2lwaWVudFVzZXJuYW1lOiBvd25lci51c2VybmFtZSB9IDogbnVsbDtcclxuICB9XHJcbiAgcmV0dXJuIG51bGw7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBjYW5EZWNsYXJlQmFua3J1cHRjeUZvckNoYXJnZShcclxuICBzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLFxyXG4gIGdwOiBTdG9yZWRHYW1lUGxheWVyLFxyXG4gIGNoYXJnZUFtb3VudDogbnVtYmVyLFxyXG4gIGNyZWRpdExpbWl0OiBudW1iZXIsXHJcbik6IGJvb2xlYW4ge1xyXG4gIGNvbnN0IGF2YWlsYWJsZUNyZWRpdCA9IE1hdGgubWF4KDAsIGNyZWRpdExpbWl0IC0gZ3AuZGVidCk7XHJcbiAgY29uc3QgbW9ydGdhZ2VWYWx1ZSA9IHN0YXRlLmJvYXJkXHJcbiAgICAuZmlsdGVyKCh0aWxlKSA9PiB0aWxlLm93bmVyUGxheWVySWQgPT09IGdwLmlkICYmICF0aWxlLmlzTW9ydGdhZ2VkICYmIHRpbGUuaG91c2VzID09PSAwKVxyXG4gICAgLnJlZHVjZSgoc3VtLCB0aWxlKSA9PiBzdW0gKyBNYXRoLmZsb29yKHRpbGUucHJpY2UgKiAwLjUpLCAwKTtcclxuICByZXR1cm4gZ3AuY2FzaCA8IGNoYXJnZUFtb3VudCAmJiBncC5jYXNoICsgYXZhaWxhYmxlQ3JlZGl0ICsgbW9ydGdhZ2VWYWx1ZSA8IGNoYXJnZUFtb3VudDtcclxufVxyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIGRlY2xhcmVQbGF5ZXJCYW5rcnVwdGN5KHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsIGdwOiBTdG9yZWRHYW1lUGxheWVyKTogdm9pZCB7XHJcbiAgaWYgKGdwLmlzQmFua3J1cHQpIHJldHVybjtcclxuICBncC5jYXNoID0gMDtcclxuICBncC5pc0JhbmtydXB0ID0gdHJ1ZTtcclxuICBmb3IgKGNvbnN0IHRpbGUgb2Ygc3RhdGUuYm9hcmQpIHtcclxuICAgIGlmICh0aWxlLm93bmVyUGxheWVySWQgPT09IGdwLmlkKSB7XHJcbiAgICAgIHRpbGUub3duZXJQbGF5ZXJJZCA9IG51bGw7XHJcbiAgICAgIHRpbGUuaG91c2VzID0gMDtcclxuICAgICAgdGlsZS5pc01vcnRnYWdlZCA9IGZhbHNlO1xyXG4gICAgfVxyXG4gIH1cclxuICBhZGRMb2coc3RhdGUsIFwic3lzdGVtXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0M0VcdTA0MzNcdTA0M0VcdTA0M0JcdTA0M0VcdTA0NDFcdTA0MzhcdTA0MzIgXHUwNDMxXHUwNDMwXHUwNDNEXHUwNDNBXHUwNDQwXHUwNDQzXHUwNDQyXHUwNDQxXHUwNDQyXHUwNDMyXHUwNDNFLiBcdTA0MjNcdTA0NDFcdTA0NTYgXHUwNDMwXHUwNDNBXHUwNDQyXHUwNDM4XHUwNDMyXHUwNDM4IFx1MDQzRlx1MDQzRVx1MDQzMlx1MDQzNVx1MDQ0MFx1MDQzRFx1MDQ0M1x1MDQ0Mlx1MDQzRSBcdTA0MzFcdTA0MzBcdTA0M0RcdTA0M0FcdTA0NDMuYCk7XHJcblxyXG4gIGNvbnN0IGFsaXZlID0gc3RhdGUucGxheWVycy5maWx0ZXIoKHBsYXllcikgPT4gIXBsYXllci5pc0JhbmtydXB0KTtcclxuICBpZiAoYWxpdmUubGVuZ3RoID09PSAxKSB7XHJcbiAgICBzdGF0ZS53aW5uZXJHYW1lUGxheWVySWQgPSBhbGl2ZVswXS5pZDtcclxuICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiZmluaXNoZWRcIjtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJzeXN0ZW1cIiwgYCR7YWxpdmVbMF0udXNlcm5hbWV9IFx1MDQzRlx1MDQzNVx1MDQ0MFx1MDQzNVx1MDQzQ1x1MDQzMFx1MDQzM1x1MDQzMFx1MDQ1NCBcdTA0NDMgXHUwNDNGXHUwNDMwXHUwNDQwXHUwNDQyXHUwNDU2XHUwNDU3IWApO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBzdGF0ZS50dXJuUGhhc2UgPSBcImVuZF90dXJuXCI7XHJcbiAgfVxyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gcGF5TGFuZGluZ0NoYXJnZShcclxuICBzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLFxyXG4gIGdwOiBTdG9yZWRHYW1lUGxheWVyLFxyXG4pOiB7IG9rOiBib29sZWFuOyBlcnJvcj86IHN0cmluZyB9IHtcclxuICBjb25zdCBjaGFyZ2UgPSBnZXRQZW5kaW5nTGFuZGluZ0NoYXJnZShzdGF0ZSwgZ3ApO1xyXG4gIGlmICghY2hhcmdlKSByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIk5vIHJlbnQgb3IgdGF4IHBheW1lbnQgaXMgcGVuZGluZ1wiIH07XHJcbiAgaWYgKCFzcGVuZENhc2goZ3AsIGNoYXJnZS5hbW91bnQpKSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlx1MDQxRFx1MDQzNVx1MDQzNFx1MDQzRVx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQ0Mlx1MDQzRFx1MDQ0Q1x1MDQzRSBcdTA0M0FcdTA0M0VcdTA0NDhcdTA0NDJcdTA0NTZcdTA0MzIuIFx1MDQyMVx1MDQzRlx1MDQzRVx1MDQ0N1x1MDQzMFx1MDQ0Mlx1MDQzQVx1MDQ0MyBcdTA0NDFcdTA0M0FcdTA0M0VcdTA0NDBcdTA0MzhcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzlcdTA0NDJcdTA0MzVcdTA0NDFcdTA0NEYgXHUwNDNBXHUwNDQwXHUwNDM1XHUwNDM0XHUwNDM4XHUwNDQyXHUwNDNFXHUwNDNDIFx1MDQzMFx1MDQzMVx1MDQzRSBcdTA0MzdcdTA0MzBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0VcdTA0NEUgXHUwNDMwXHUwNDNBXHUwNDQyXHUwNDM4XHUwNDMyXHUwNDU2XHUwNDMyLlwiIH07XHJcbiAgfVxyXG5cclxuICBsZXQgamFja3BvdENvbnRyaWJ1dGlvbiA9IDA7XHJcbiAgaWYgKGNoYXJnZS50eXBlID09PSBcInJlbnRcIikge1xyXG4gICAgY29uc3QgdGlsZSA9IHN0YXRlLmJvYXJkW2dwLnBvc2l0aW9uXTtcclxuICAgIGNvbnN0IG93bmVyID0gdGlsZSAmJiBzdGF0ZS5wbGF5ZXJzLmZpbmQoKHBsYXllcikgPT4gcGxheWVyLmlkID09PSB0aWxlLm93bmVyUGxheWVySWQpO1xyXG4gICAgaWYgKHN0YXRlLmJvYXJkLnNvbWUoKGJvYXJkVGlsZSkgPT4gYm9hcmRUaWxlLnR5cGUgPT09IFwiamFja3BvdFwiKSkge1xyXG4gICAgICBqYWNrcG90Q29udHJpYnV0aW9uID0gTWF0aC5mbG9vcihjaGFyZ2UuYW1vdW50ICogKHN0YXRlLnJ1bGVzPy5qYWNrcG90U2hhcmUgPz8gSkFDS1BPVF9SRU5UX1NIQVJFKSk7XHJcbiAgICAgIHN0YXRlLmphY2twb3RQb29sID0gTWF0aC5tYXgoMCwgc3RhdGUuamFja3BvdFBvb2wgPz8gMCkgKyBqYWNrcG90Q29udHJpYnV0aW9uO1xyXG4gICAgfVxyXG4gICAgaWYgKG93bmVyICYmICFvd25lci5pc0JhbmtydXB0KSBvd25lci5jYXNoICs9IGNoYXJnZS5hbW91bnQgLSBqYWNrcG90Q29udHJpYnV0aW9uO1xyXG4gIH1cclxuICBhZGRMb2coXHJcbiAgICBzdGF0ZSxcclxuICAgIFwicmVudFwiLFxyXG4gICAgY2hhcmdlLnR5cGUgPT09IFwidGF4XCJcclxuICAgICAgPyBgJHtncC51c2VybmFtZX0gXHUwNDNGXHUwNDU2XHUwNDM0XHUwNDQyXHUwNDMyXHUwNDM1XHUwNDQwXHUwNDM0XHUwNDM2XHUwNDQzXHUwNDU0IFx1MDQzRVx1MDQzRlx1MDQzQlx1MDQzMFx1MDQ0Mlx1MDQ0MyBcdTA0MUZcdTA0M0VcdTA0MzRcdTA0MzBcdTA0NDJcdTA0M0FcdTA0NDMgJHtmbXRVc2QoY2hhcmdlLmFtb3VudCl9LmBcclxuICAgICAgOiBqYWNrcG90Q29udHJpYnV0aW9uID4gMFxyXG4gICAgICAgID8gYCR7Z3AudXNlcm5hbWV9IFx1MDQ0MVx1MDQzRlx1MDQzQlx1MDQzMFx1MDQ0N1x1MDQ0M1x1MDQ1NCBcdTA0M0VcdTA0NDBcdTA0MzVcdTA0M0RcdTA0MzRcdTA0NDMgJHtmbXRVc2QoY2hhcmdlLmFtb3VudCl9OiAke2ZtdFVzZChqYWNrcG90Q29udHJpYnV0aW9uKX0gXHUwNDM0XHUwNDNFIFx1MDQzNFx1MDQzNlx1MDQzNVx1MDQzQVx1MDQzRlx1MDQzRVx1MDQ0Mlx1MDQ0MywgJHtmbXRVc2QoY2hhcmdlLmFtb3VudCAtIGphY2twb3RDb250cmlidXRpb24pfSBcdTA0MzNcdTA0NDBcdTA0MzBcdTA0MzJcdTA0NDZcdTA0NEUgJHtjaGFyZ2UucmVjaXBpZW50VXNlcm5hbWV9LmBcclxuICAgICAgICA6IGAke2dwLnVzZXJuYW1lfSBcdTA0M0ZcdTA0NTZcdTA0MzRcdTA0NDJcdTA0MzJcdTA0MzVcdTA0NDBcdTA0MzRcdTA0MzZcdTA0NDNcdTA0NTQgXHUwNDNFXHUwNDQwXHUwNDM1XHUwNDNEXHUwNDM0XHUwNDQzICR7Zm10VXNkKGNoYXJnZS5hbW91bnQpfSBcdTA0MzNcdTA0NDBcdTA0MzBcdTA0MzJcdTA0NDZcdTA0NEUgJHtjaGFyZ2UucmVjaXBpZW50VXNlcm5hbWV9LmAsXHJcbiAgKTtcclxuXHJcbiAgY29uc3QgaXNEb3VibGUgPSBzdGF0ZS5sYXN0RGljZS5sZW5ndGggPT09IDIgJiYgc3RhdGUubGFzdERpY2VbMF0gPT09IHN0YXRlLmxhc3REaWNlWzFdO1xyXG4gIHN0YXRlLnR1cm5QaGFzZSA9IGlzRG91YmxlICYmICFncC5pbkphaWwgPyBcInJvbGxcIiA6IFwiZW5kX3R1cm5cIjtcclxuICByZXR1cm4geyBvazogdHJ1ZSB9O1xyXG59XHJcblxyXG5jb25zdCBFVkVOVF9DQVJEUyA9IFtcclxuICB7XHJcbiAgICBrZXk6IFwiY2l0eV9leHByZXNzXCIsXHJcbiAgICB0aXRsZTogXCJcdTA0MUNcdTA0NTZcdTA0NDFcdTA0NENcdTA0M0FcdTA0MzhcdTA0MzkgXHUwNDM1XHUwNDNBXHUwNDQxXHUwNDNGXHUwNDQwXHUwNDM1XHUwNDQxXCIsXHJcbiAgICBkZXNjcmlwdGlvbjogXCJcdTA0MjJcdTA0MzVcdTA0M0JcdTA0MzVcdTA0M0ZcdTA0M0VcdTA0NDBcdTA0NDIgXHUwNDNEXHUwNDMwIFx1MDBBQlx1MDQyMVx1MDQ0Mlx1MDQzMFx1MDQ0MFx1MDQ0Mlx1MDBCQiBcdTA0NTYgXHUwNDMxXHUwNDNFXHUwNDNEXHUwNDQzXHUwNDQxIDIwMCAwMDAkLlwiLFxyXG4gICAgZWZmZWN0OiBcInN0YXJ0XCIsXHJcbiAgfSxcclxuICB7XHJcbiAgICBrZXk6IFwibG90dGVyeV90aWNrZXRcIixcclxuICAgIHRpdGxlOiBcIlx1MDQyOVx1MDQzMFx1MDQ0MVx1MDQzQlx1MDQzOFx1MDQzMlx1MDQzOFx1MDQzOSBcdTA0M0FcdTA0MzJcdTA0MzhcdTA0NDJcdTA0M0VcdTA0M0FcIixcclxuICAgIGRlc2NyaXB0aW9uOiBcIjUwJSBcdTA0NDhcdTA0MzBcdTA0M0RcdTA0NDEgXHUwNDMyXHUwNDM4XHUwNDMzXHUwNDQwXHUwNDMwXHUwNDQyXHUwNDM4IDMwMCAwMDAkOyBcdTA0NTZcdTA0M0RcdTA0MzBcdTA0M0FcdTA0NDhcdTA0MzUgXHUwNDQxXHUwNDNGXHUwNDNCXHUwNDMwXHUwNDQyXHUwNDM4IFx1MDQ0OFx1MDQ0Mlx1MDQ0MFx1MDQzMFx1MDQ0NCAxMDAgMDAwJC5cIixcclxuICAgIGVmZmVjdDogXCJsb3R0ZXJ5XCIsXHJcbiAgfSxcclxuICB7XHJcbiAgICBrZXk6IFwiaW52ZXN0b3JfZGl2aWRlbmRcIixcclxuICAgIHRpdGxlOiBcIlx1MDQxNFx1MDQzOFx1MDQzMlx1MDQ1Nlx1MDQzNFx1MDQzNVx1MDQzRFx1MDQzNFx1MDQzOCBcdTA0NTZcdTA0M0RcdTA0MzJcdTA0MzVcdTA0NDFcdTA0NDJcdTA0M0VcdTA0NDBcdTA0MzBcIixcclxuICAgIGRlc2NyaXB0aW9uOiBcIlx1MDQxQ1x1MDQ1Nlx1MDQ0MVx1MDQ0Q1x1MDQzQVx1MDQzOFx1MDQzOSBcdTA0NDRcdTA0M0VcdTA0M0RcdTA0MzQgXHUwNDNGXHUwNDM1XHUwNDQwXHUwNDM1XHUwNDNBXHUwNDMwXHUwNDM3XHUwNDQzXHUwNDU0IFx1MDQzRFx1MDQzMCBcdTA0NDBcdTA0MzBcdTA0NDVcdTA0NDNcdTA0M0RcdTA0M0VcdTA0M0EgMTUwIDAwMCQuXCIsXHJcbiAgICBlZmZlY3Q6IFwiY2FzaFwiLFxyXG4gICAgY2FzaERlbHRhOiAxNTAwMDAsXHJcbiAgfSxcclxuICB7XHJcbiAgICBrZXk6IFwiYnJhbmNoX3JlcGFpclwiLFxyXG4gICAgdGl0bGU6IFwiXHUwNDIyXHUwNDM1XHUwNDQwXHUwNDNDXHUwNDU2XHUwNDNEXHUwNDNFXHUwNDMyXHUwNDM4XHUwNDM5IFx1MDQ0MFx1MDQzNVx1MDQzQ1x1MDQzRVx1MDQzRFx1MDQ0MlwiLFxyXG4gICAgZGVzY3JpcHRpb246IFwiXHUwNDFEXHUwNDM1XHUwNDQxXHUwNDNGXHUwNDNFXHUwNDM0XHUwNDU2XHUwNDMyXHUwNDMwXHUwNDNEXHUwNDU2IFx1MDQzMlx1MDQzOFx1MDQ0Mlx1MDQ0MFx1MDQzMFx1MDQ0Mlx1MDQzOCBcdTA0M0RcdTA0MzAgXHUwNDQ0XHUwNDU2XHUwNDNCXHUwNDU2XHUwNDRFOiBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDJcdTA0MzggMTAwIDAwMCQuXCIsXHJcbiAgICBlZmZlY3Q6IFwiY2FzaFwiLFxyXG4gICAgY2FzaERlbHRhOiAtMTAwMDAwLFxyXG4gIH0sXHJcbiAge1xyXG4gICAga2V5OiBcImNhc2lub19yb3V0ZVwiLFxyXG4gICAgdGl0bGU6IFwiXHUwNDIyXHUwNDMwXHUwNDU0XHUwNDNDXHUwNDNEXHUwNDM4XHUwNDM5IFx1MDQzQ1x1MDQzMFx1MDQ0MFx1MDQ0OFx1MDQ0MFx1MDQ0M1x1MDQ0MlwiLFxyXG4gICAgZGVzY3JpcHRpb246IFwiXHUwNDIyXHUwNDM1XHUwNDNCXHUwNDM1XHUwNDNGXHUwNDNFXHUwNDQwXHUwNDQyIFx1MDQzNFx1MDQzRSBcdTA0MUFcdTA0MzBcdTA0MzdcdTA0MzhcdTA0M0RcdTA0M0UuIFx1MDQxQ1x1MDQzRVx1MDQzNlx1MDQzRFx1MDQzMCBcdTA0MzdcdTA0NDBcdTA0M0VcdTA0MzFcdTA0MzhcdTA0NDJcdTA0MzggXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDMyXHUwNDNBXHUwNDQzIFx1MDQzNFx1MDQzRSA1MDAgMDAwJC5cIixcclxuICAgIGVmZmVjdDogXCJjYXNpbm9cIixcclxuICB9LFxyXG5dIGFzIGNvbnN0O1xyXG5cclxuZnVuY3Rpb24gc2h1ZmZsZWRFdmVudENhcmRLZXlzKCk6IHN0cmluZ1tdIHtcclxuICBjb25zdCBrZXlzOiBzdHJpbmdbXSA9IEVWRU5UX0NBUkRTLm1hcCgoY2FyZCkgPT4gY2FyZC5rZXkpO1xyXG4gIGZvciAobGV0IGkgPSBrZXlzLmxlbmd0aCAtIDE7IGkgPiAwOyBpIC09IDEpIHtcclxuICAgIGNvbnN0IGogPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAoaSArIDEpKTtcclxuICAgIFtrZXlzW2ldLCBrZXlzW2pdXSA9IFtrZXlzW2pdLCBrZXlzW2ldXTtcclxuICB9XHJcbiAgcmV0dXJuIGtleXM7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGFwcGx5RXZlbnRDYXJkKHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsIGdwOiBTdG9yZWRHYW1lUGxheWVyLCBjYXJkOiAodHlwZW9mIEVWRU5UX0NBUkRTKVtudW1iZXJdKTogdm9pZCB7XHJcbiAgbGV0IGRlc2NyaXB0aW9uOiBzdHJpbmcgPSBjYXJkLmRlc2NyaXB0aW9uO1xyXG4gIGlmIChjYXJkLmVmZmVjdCA9PT0gXCJzdGFydFwiKSB7XHJcbiAgICBncC5wb3NpdGlvbiA9IDA7XHJcbiAgICBjb25zdCBzdGFydCA9IHRlbXBsZVBheW91dChncCwgc3RhcnRCb251cyhzdGF0ZSkpO1xyXG4gICAgZ3AuY2FzaCArPSBzdGFydC5hbW91bnQ7XHJcbiAgICBpZiAoc3RhcnQubm90ZSkgZGVzY3JpcHRpb24gPSBgJHtkZXNjcmlwdGlvbn0gXHUwNDIxXHUwNDQyXHUwNDMwXHUwNDQwXHUwNDQyOiArJHtmbXRVc2Qoc3RhcnQuYW1vdW50KX0ke3N0YXJ0Lm5vdGV9LmA7XHJcbiAgfSBlbHNlIGlmIChjYXJkLmVmZmVjdCA9PT0gXCJsb3R0ZXJ5XCIpIHtcclxuICAgIGlmIChNYXRoLnJhbmRvbSgpIDwgMC41KSB7XHJcbiAgICAgIGdwLmNhc2ggKz0gMzAwMDAwO1xyXG4gICAgICBkZXNjcmlwdGlvbiA9IFwiXHUwNDFCXHUwNDNFXHUwNDQyXHUwNDM1XHUwNDQwXHUwNDM1XHUwNDRGIFx1MDQzRlx1MDQ0MFx1MDQzOFx1MDQzRFx1MDQzNVx1MDQ0MVx1MDQzQlx1MDQzMCBcdTA0MzJcdTA0MzhcdTA0MzNcdTA0NDBcdTA0MzBcdTA0NDggMzAwIDAwMCQhXCI7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBjb25zdCBwYWlkID0gc3BlbmRBdmFpbGFibGVDYXNoKGdwLCAxMDAwMDApO1xyXG4gICAgICBkZXNjcmlwdGlvbiA9IGBcdTA0MURcdTA0MzUgXHUwNDNGXHUwNDNFXHUwNDQ5XHUwNDMwXHUwNDQxXHUwNDQyXHUwNDM4XHUwNDNCXHUwNDNFOiBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDdcdTA0MzVcdTA0M0RcdTA0M0UgXHUwNDQ4XHUwNDQyXHUwNDQwXHUwNDMwXHUwNDQ0ICR7Zm10VXNkKHBhaWQpfSBcdTA0MzcgMTAwIDAwMCQuYDtcclxuICAgIH1cclxuICB9IGVsc2UgaWYgKGNhcmQuZWZmZWN0ID09PSBcImNhc2hcIikge1xyXG4gICAgaWYgKGNhcmQuY2FzaERlbHRhIDwgMCkge1xyXG4gICAgICBjb25zdCBwYWlkID0gc3BlbmRBdmFpbGFibGVDYXNoKGdwLCBNYXRoLmFicyhjYXJkLmNhc2hEZWx0YSkpO1xyXG4gICAgICBkZXNjcmlwdGlvbiA9IGAke2NhcmQudGl0bGV9OiBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDdcdTA0MzVcdTA0M0RcdTA0M0UgJHtmbXRVc2QocGFpZCl9IFx1MDQzNyAke2ZtdFVzZChNYXRoLmFicyhjYXJkLmNhc2hEZWx0YSkpfS5gO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgZ3AuY2FzaCArPSBjYXJkLmNhc2hEZWx0YTtcclxuICAgIH1cclxuICB9IGVsc2Uge1xyXG4gICAgZ3AucG9zaXRpb24gPSAyMTtcclxuICB9XHJcblxyXG4gIHN0YXRlLnBlbmRpbmdFdmVudENhcmRDaG9pY2UgPSB1bmRlZmluZWQ7XHJcbiAgYWRkTG9nKFxyXG4gICAgc3RhdGUsXHJcbiAgICBcImV2ZW50XCIsXHJcbiAgICBgJHtncC51c2VybmFtZX0gXHUwNDMyXHUwNDU2XHUwNDM0XHUwNDNBXHUwNDQwXHUwNDM4XHUwNDMyXHUwNDMwXHUwNDU0IFx1MDQzQVx1MDQzMFx1MDQ0MFx1MDQ0Mlx1MDQzQVx1MDQ0MyBcdTAwQUIke2NhcmQudGl0bGV9XHUwMEJCLiAke2Rlc2NyaXB0aW9ufWAsXHJcbiAgICB7IGtleTogY2FyZC5rZXksIHRpdGxlOiBjYXJkLnRpdGxlLCBkZXNjcmlwdGlvbiwgcGxheWVySWQ6IGdwLmlkIH0sXHJcbiAgKTtcclxuICBpZiAoY2FyZC5lZmZlY3QgPT09IFwiY2FzaW5vXCIpIHtcclxuICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiYWN0aW9uXCI7XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG4gIGNoZWNrQmFua3J1cHRjeShzdGF0ZSwgZ3ApO1xyXG4gIGlmIChzdGF0ZS50dXJuUGhhc2UgIT09IFwiZmluaXNoZWRcIikge1xyXG4gICAgY29uc3QgaXNEb3VibGUgPSBzdGF0ZS5sYXN0RGljZS5sZW5ndGggPT09IDIgJiYgc3RhdGUubGFzdERpY2VbMF0gPT09IHN0YXRlLmxhc3REaWNlWzFdO1xyXG4gICAgc3RhdGUudHVyblBoYXNlID0gaXNEb3VibGUgPyBcInJvbGxcIiA6IFwiZW5kX3R1cm5cIjtcclxuICB9XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBjaG9vc2VFdmVudENhcmRGb3JQbGF5ZXIoXHJcbiAgc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSxcclxuICBncDogU3RvcmVkR2FtZVBsYXllcixcclxuICBzbG90OiBudW1iZXIsXHJcbik6IHsgb2s6IGJvb2xlYW47IGVycm9yPzogc3RyaW5nIH0ge1xyXG4gIGNvbnN0IHBlbmRpbmcgPSBzdGF0ZS5wZW5kaW5nRXZlbnRDYXJkQ2hvaWNlO1xyXG4gIGlmIChzdGF0ZS50dXJuUGhhc2UgIT09IFwiZXZlbnRfY2FyZF9jaG9pY2VcIiB8fCAhcGVuZGluZyB8fCBwZW5kaW5nLnBsYXllcklkICE9PSBncC5pZCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJObyBldmVudCBjYXJkIGNob2ljZSBpcyBwZW5kaW5nIGZvciB0aGlzIHBsYXllclwiIH07XHJcbiAgfVxyXG4gIGlmICghTnVtYmVyLmlzSW50ZWdlcihzbG90KSB8fCBzbG90IDwgMCB8fCBzbG90ID49IHBlbmRpbmcuY2FyZEtleXMubGVuZ3RoKSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIkludmFsaWQgZmFjZS1kb3duIGNhcmQgc2VsZWN0aW9uXCIgfTtcclxuICB9XHJcbiAgY29uc3Qgc2VsZWN0ZWRLZXkgPSBwZW5kaW5nLmNhcmRLZXlzW3Nsb3RdO1xyXG4gIGNvbnN0IHNlbGVjdGVkQ2FyZCA9IEVWRU5UX0NBUkRTLmZpbmQoKGNhcmQpID0+IGNhcmQua2V5ID09PSBzZWxlY3RlZEtleSk7XHJcbiAgaWYgKCFzZWxlY3RlZENhcmQpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiU2VsZWN0ZWQgY2FyZCBpcyBubyBsb25nZXIgYXZhaWxhYmxlXCIgfTtcclxuICB9XHJcbiAgYXBwbHlFdmVudENhcmQoc3RhdGUsIGdwLCBzZWxlY3RlZENhcmQpO1xyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBjYWxjdWxhdGVOZXRXb3J0aChzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBncDogU3RvcmVkR2FtZVBsYXllcik6IG51bWJlciB7XHJcbiAgY29uc3QgYXNzZXRWYWx1ZSA9IHN0YXRlLmJvYXJkXHJcbiAgICAuZmlsdGVyKCh0KSA9PiB0Lm93bmVyUGxheWVySWQgPT09IGdwLmlkKVxyXG4gICAgLnJlZHVjZSgoc3VtLCB0KSA9PiBzdW0gKyAodC5pc01vcnRnYWdlZCA/IE1hdGguZmxvb3IodC5wcmljZSAqIDAuNSkgOiB0LnByaWNlKSArIHQuaG91c2VzICogdC5ob3VzZUNvc3QsIDApO1xyXG4gIHJldHVybiBncC5jYXNoICsgYXNzZXRWYWx1ZSAtIGdwLmRlYnQ7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBjaGVja0JhbmtydXB0Y3koc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSwgZ3A6IFN0b3JlZEdhbWVQbGF5ZXIpOiB2b2lkIHtcclxuICBpZiAoZ3AuY2FzaCA8IDApIGRlY2xhcmVQbGF5ZXJCYW5rcnVwdGN5KHN0YXRlLCBncCk7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiByb2xsRGljZUZvclBsYXllcihzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBncDogU3RvcmVkR2FtZVBsYXllcik6IHZvaWQge1xyXG4gIGNvbnN0IGJvYXJkTGVuID0gc3RhdGUuYm9hcmQubGVuZ3RoIHx8IEJPQVJEX1NJWkU7XHJcbiAgY29uc3Qgb3ZlcnJpZGUgPSBzdGF0ZS5uZXh0Um9sbE92ZXJyaWRlPy5nYW1lUGxheWVySWQgPT09IGdwLmlkID8gc3RhdGUubmV4dFJvbGxPdmVycmlkZSA6IHVuZGVmaW5lZDtcclxuICBpZiAob3ZlcnJpZGUpIGRlbGV0ZSBzdGF0ZS5uZXh0Um9sbE92ZXJyaWRlO1xyXG4gIGNvbnN0IHZhbGlkUGFpcnMgPSBvdmVycmlkZSAmJiBOdW1iZXIuaXNJbnRlZ2VyKG92ZXJyaWRlLnRvdGFsKSAmJiBvdmVycmlkZS50b3RhbCA+PSAyICYmIG92ZXJyaWRlLnRvdGFsIDw9IDEyXHJcbiAgICA/IEFycmF5LmZyb20oeyBsZW5ndGg6IDYgfSwgKF8sIGluZGV4KSA9PiBpbmRleCArIDEpXHJcbiAgICAgICAgLm1hcCgoZmlyc3QpID0+IFtmaXJzdCwgb3ZlcnJpZGUudG90YWwgLSBmaXJzdF0gYXMgY29uc3QpXHJcbiAgICAgICAgLmZpbHRlcigocGFpcikgPT4gcGFpclsxXSA+PSAxICYmIHBhaXJbMV0gPD0gNilcclxuICAgIDogW107XHJcbiAgY29uc3QgY2hvc2VuUGFpciA9IHZhbGlkUGFpcnMubGVuZ3RoID4gMCA/IHZhbGlkUGFpcnNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogdmFsaWRQYWlycy5sZW5ndGgpXSA6IHVuZGVmaW5lZDtcclxuICBjb25zdCBkMSA9IGNob3NlblBhaXI/LlswXSA/PyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiA2KSArIDE7XHJcbiAgY29uc3QgZDIgPSBjaG9zZW5QYWlyPy5bMV0gPz8gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogNikgKyAxO1xyXG4gIGNvbnN0IHN1bSA9IGQxICsgZDI7XHJcbiAgY29uc3QgaXNEb3VibGUgPSBkMSA9PT0gZDI7XHJcbiAgc3RhdGUubGFzdERpY2UgPSBbZDEsIGQyXTtcclxuICAvLyBFYWNoIHJvbGwgb2YgYSB0dXJuIChhIGRvdWJsZSBnaXZlcyBhbm90aGVyKSBhbGxvd3Mgb25lIG1vcmUgYnJhbmNoIHRvIGJlIGJ1aWx0LlxyXG4gIHN0YXRlLnJvbGxzVGhpc1R1cm4gPSAoc3RhdGUucm9sbHNUaGlzVHVybiA/PyAwKSArIDE7XHJcbiAgaWYgKHN0YXRlLnJvbGxzVGhpc1R1cm4gPiAxKSBncC5sYXN0QnVpbGRUdXJuTnVtYmVyID0gdW5kZWZpbmVkO1xyXG5cclxuICBpZiAoZ3AuaW5KYWlsKSB7XHJcbiAgICBpZiAoaXNEb3VibGUpIHtcclxuICAgICAgZ3AuaW5KYWlsID0gZmFsc2U7XHJcbiAgICAgIGdwLmphaWxUdXJucyA9IDA7XHJcbiAgICAgIGFkZExvZyhzdGF0ZSwgXCJyb2xsXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0MzJcdTA0MzhcdTA0M0FcdTA0MzhcdTA0MzRcdTA0MzBcdTA0NTQgXHUwNDM0XHUwNDQzXHUwNDMxXHUwNDNCXHUwNDRDICR7ZDF9OiR7ZDJ9IFx1MDQ1NiBcdTA0MzJcdTA0MzhcdTA0NDVcdTA0M0VcdTA0MzRcdTA0MzhcdTA0NDJcdTA0NEMgXHUwNDM3IFx1MDQzMidcdTA0NEZcdTA0MzdcdTA0M0RcdTA0MzhcdTA0NDZcdTA0NTYgXHUwNDMxXHUwNDM1XHUwNDM3XHUwNDNBXHUwNDNFXHUwNDQ4XHUwNDQyXHUwNDNFXHUwNDMyXHUwNDNEXHUwNDNFIWApO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgZ3AuamFpbFR1cm5zICs9IDE7XHJcbiAgICAgIGNvbnN0IGxlZnQgPSBNYXRoLm1heCgwLCBKQUlMX0ZSRUVfVFJJRVMgLSBncC5qYWlsVHVybnMpO1xyXG4gICAgICBhZGRMb2coXHJcbiAgICAgICAgc3RhdGUsXHJcbiAgICAgICAgXCJyb2xsXCIsXHJcbiAgICAgICAgbGVmdCA+IDBcclxuICAgICAgICAgID8gYCR7Z3AudXNlcm5hbWV9IFx1MDQzMlx1MDQzOFx1MDQzQVx1MDQzOFx1MDQzNFx1MDQzMFx1MDQ1NCAke2QxfToke2QyfSBcdTA0NTYgXHUwNDM3XHUwNDMwXHUwNDNCXHUwNDM4XHUwNDQ4XHUwNDMwXHUwNDU0XHUwNDQyXHUwNDRDXHUwNDQxXHUwNDRGIFx1MDQ0MyBcdTA0MzInXHUwNDRGXHUwNDM3XHUwNDNEXHUwNDM4XHUwNDQ2XHUwNDU2LiBcdTA0MjFcdTA0M0ZcdTA0NDBcdTA0M0VcdTA0MzEgXHUwNDNEXHUwNDMwIFx1MDQzNFx1MDQ0M1x1MDQzMVx1MDQzQlx1MDQ0QzogJHtsZWZ0fS5gXHJcbiAgICAgICAgICA6IGAke2dwLnVzZXJuYW1lfSBcdTA0MzJcdTA0MzhcdTA0M0FcdTA0MzhcdTA0MzRcdTA0MzBcdTA0NTQgJHtkMX06JHtkMn0uIFx1MDQyMVx1MDQzRlx1MDQ0MFx1MDQzRVx1MDQzMVx1MDQzOCBcdTA0MzJcdTA0MzhcdTA0NDdcdTA0MzVcdTA0NDBcdTA0M0ZcdTA0MzBcdTA0M0RcdTA0M0U6IFx1MDQzRFx1MDQzMFx1MDQ0MVx1MDQ0Mlx1MDQ0M1x1MDQzRlx1MDQzRFx1MDQzRVx1MDQzM1x1MDQzRSBcdTA0NDVcdTA0M0VcdTA0MzRcdTA0NDMgXHUwNDQyXHUwNDQwXHUwNDM1XHUwNDMxXHUwNDMwIFx1MDQ0MVx1MDQzRlx1MDQzQlx1MDQzMFx1MDQ0Mlx1MDQzOFx1MDQ0Mlx1MDQzOCAke2ZtdFVzZChKQUlMX1JFTEVBU0VfRkVFKX0uYCxcclxuICAgICAgKTtcclxuICAgICAgc3RhdGUudHVyblBoYXNlID0gXCJlbmRfdHVyblwiO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBjb25zdCBvbGRQb3MgPSBncC5wb3NpdGlvbjtcclxuICBjb25zdCBtb3ZlQmFja3dhcmQgPSBncC5tb3ZlQmFja3dhcmRPbk5leHRNb3ZlID09PSB0cnVlO1xyXG4gIGdwLm1vdmVCYWNrd2FyZE9uTmV4dE1vdmUgPSBmYWxzZTtcclxuICBsZXQgbmV3UG9zID0gKG9sZFBvcyArIChtb3ZlQmFja3dhcmQgPyAtc3VtIDogc3VtKSArIGJvYXJkTGVuKSAlIGJvYXJkTGVuO1xyXG4gIGdwLnBvc2l0aW9uID0gbmV3UG9zO1xyXG5cclxuICBpZiAoIW1vdmVCYWNrd2FyZCAmJiBuZXdQb3MgPCBvbGRQb3MpIHtcclxuICAgIGNvbnN0IHN0YXJ0ID0gdGVtcGxlUGF5b3V0KGdwLCBzdGFydEJvbnVzKHN0YXRlKSk7XHJcbiAgICBncC5jYXNoICs9IHN0YXJ0LmFtb3VudDtcclxuICAgIGlmIChncC5kZWJ0ID4gMCkge1xyXG4gICAgICBjb25zdCBpbnRlcmVzdCA9IE1hdGguY2VpbChncC5kZWJ0ICogMC4xKTtcclxuICAgICAgY29uc3QgcGFpZEludGVyZXN0ID0gc3BlbmRBdmFpbGFibGVDYXNoKGdwLCBpbnRlcmVzdCk7XHJcbiAgICAgIGdwLmxvYW5JbnRlcmVzdER1ZSA9IGludGVyZXN0O1xyXG4gICAgICBhZGRMb2coXHJcbiAgICAgICAgc3RhdGUsXHJcbiAgICAgICAgXCJsb2FuXCIsXHJcbiAgICAgICAgYCR7Z3AudXNlcm5hbWV9IFx1MDQzRlx1MDQ0MFx1MDQzRVx1MDQzOVx1MDQ0OFx1MDQzRVx1MDQzMiBcdTA0MjFcdTA0NDJcdTA0MzBcdTA0NDBcdTA0NDIgKCske2ZtdFVzZChzdGFydC5hbW91bnQpfSR7c3RhcnQubm90ZX0pIFx1MDQ1NiBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDJcdTA0MzhcdTA0MzIgXHUwNDMyXHUwNDU2XHUwNDM0XHUwNDQxXHUwNDNFXHUwNDQyXHUwNDNBXHUwNDM4IFx1MDQzN1x1MDQzMCBcdTA0M0FcdTA0NDBcdTA0MzVcdTA0MzRcdTA0MzhcdTA0NDJcdTA0M0VcdTA0M0MgKC0ke2ZtdFVzZChwYWlkSW50ZXJlc3QpfSBcdTA0MzcgJHtmbXRVc2QoaW50ZXJlc3QpfSkuYCxcclxuICAgICAgKTtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIGFkZExvZyhzdGF0ZSwgXCJyb2xsXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0M0ZcdTA0NDBcdTA0M0VcdTA0MzlcdTA0NDhcdTA0M0VcdTA0MzIgXHUwNDIxXHUwNDQyXHUwNDMwXHUwNDQwXHUwNDQyIFx1MDQ1NiBcdTA0M0VcdTA0NDJcdTA0NDBcdTA0MzhcdTA0M0NcdTA0MzBcdTA0MzIgKyR7Zm10VXNkKHN0YXJ0LmFtb3VudCl9JHtzdGFydC5ub3RlfS5gKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIGxldCB0aWxlID0gc3RhdGUuYm9hcmRbbmV3UG9zXTtcclxuICBhZGRMb2coXHJcbiAgICBzdGF0ZSxcclxuICAgIFwicm9sbFwiLFxyXG4gICAgYCR7Z3AudXNlcm5hbWV9IFx1MDQzMlx1MDQzOFx1MDQzQVx1MDQzOFx1MDQzNFx1MDQzMFx1MDQ1NCAke2QxfSBcdTA0NTYgJHtkMn0gXHUwNDQyXHUwNDMwIFx1MDQ0MFx1MDQ0M1x1MDQ0NVx1MDQzMFx1MDQ1NFx1MDQ0Mlx1MDQ0Q1x1MDQ0MVx1MDQ0RiAke21vdmVCYWNrd2FyZCA/IFwiXHUwNDNEXHUwNDMwXHUwNDM3XHUwNDMwXHUwNDM0XCIgOiBcIlx1MDQzMlx1MDQzRlx1MDQzNVx1MDQ0MFx1MDQzNVx1MDQzNFwifSBcdTA0M0RcdTA0MzAgJHtzdW19IFx1MDQzQVx1MDQzQlx1MDQ1Nlx1MDQ0Mlx1MDQzOFx1MDQzRFx1MDQzRVx1MDQzQSBcdTA0MzRcdTA0M0UgXHUwMEFCJHt0aWxlTGFiZWwodGlsZSl9XHUwMEJCLmAsXHJcbiAgKTtcclxuXHJcbiAgaWYgKHRpbGUudHlwZSA9PT0gXCJiYWNrXCIpIHtcclxuICAgIGdwLm1vdmVCYWNrd2FyZE5leHRUdXJuID0gdHJ1ZTtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJldmVudFwiLCBgJHtncC51c2VybmFtZX0gXHUwNDM3XHUwNDQzXHUwNDNGXHUwNDM4XHUwNDNEXHUwNDRGXHUwNDU0XHUwNDQyXHUwNDRDXHUwNDQxXHUwNDRGIFx1MDQzRFx1MDQzMCBcdTAwQUJcdTA0MURcdTA0MzBcdTA0MzdcdTA0MzBcdTA0MzRcdTAwQkIuIFx1MDQxRFx1MDQzMFx1MDQ0MVx1MDQ0Mlx1MDQ0M1x1MDQzRlx1MDQzRFx1MDQzOFx1MDQzOSBcdTA0NDVcdTA0NTZcdTA0MzQgXHUwNDMxXHUwNDQzXHUwNDM0XHUwNDM1IFx1MDQ0MyBcdTA0MzdcdTA0MzJcdTA0M0VcdTA0NDBcdTA0M0VcdTA0NDJcdTA0M0RcdTA0M0VcdTA0M0NcdTA0NDMgXHUwNDNEXHUwNDMwXHUwNDNGXHUwNDQwXHUwNDRGXHUwNDNDXHUwNDNBXHUwNDQzLmApO1xyXG4gIH1cclxuXHJcbiAgaWYgKHRpbGUudHlwZSA9PT0gXCJza2lwXCIpIHtcclxuICAgIGdwLnNraXBOZXh0VHVybiA9IHRydWU7XHJcbiAgICBhZGRMb2coc3RhdGUsIFwiZXZlbnRcIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQzN1x1MDQ0M1x1MDQzRlx1MDQzOFx1MDQzRFx1MDQ0Rlx1MDQ1NFx1MDQ0Mlx1MDQ0Q1x1MDQ0MVx1MDQ0RiBcdTA0M0RcdTA0MzAgXHUwMEFCXHUwNDFGXHUwNDQwXHUwNDNFXHUwNDNGXHUwNDQzXHUwNDQxXHUwNDNBXHUwMEJCIFx1MDQ1NiBcdTA0M0ZcdTA0NDBcdTA0M0VcdTA0M0ZcdTA0NDNcdTA0NDFcdTA0NDJcdTA0MzhcdTA0NDJcdTA0NEMgXHUwNDNEXHUwNDMwXHUwNDQxXHUwNDQyXHUwNDQzXHUwNDNGXHUwNDNEXHUwNDM4XHUwNDM5IFx1MDQ0MVx1MDQzMlx1MDQ1Nlx1MDQzOSBcdTA0NDVcdTA0NTZcdTA0MzQuYCk7XHJcbiAgICBzdGF0ZS50dXJuUGhhc2UgPSBcImVuZF90dXJuXCI7XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG5cclxuICBpZiAodGlsZS50eXBlID09PSBcInByb3BlcnR5X2dhbWJsZVwiKSB7XHJcbiAgICBhcHBseVByb3BlcnR5R2FtYmxlKHN0YXRlLCBncCk7XHJcbiAgICBpZiAoc3RhdGUudHVyblBoYXNlICE9PSBcImZpbmlzaGVkXCIpIHtcclxuICAgICAgc3RhdGUudHVyblBoYXNlID0gaXNEb3VibGUgJiYgIWdwLmluSmFpbCA/IFwicm9sbFwiIDogXCJlbmRfdHVyblwiO1xyXG4gICAgfVxyXG4gICAgcmV0dXJuO1xyXG4gIH1cclxuXHJcbiAgaWYgKHRpbGUudHlwZSA9PT0gXCJjYXNpbm9cIikge1xyXG4gICAgYWRkTG9nKHN0YXRlLCBcImV2ZW50XCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0M0ZcdTA0M0VcdTA0NDJcdTA0NDBcdTA0MzBcdTA0M0ZcdTA0M0JcdTA0NEZcdTA0NTQgXHUwNDM0XHUwNDNFIFx1MDQxQVx1MDQzMFx1MDQzN1x1MDQzOFx1MDQzRFx1MDQzRS4gXHUwNDFFXHUwNDMxXHUwNDM1XHUwNDQwXHUwNDU2XHUwNDQyXHUwNDRDIFx1MDQzQVx1MDQzRVx1MDQzQlx1MDQ1Nlx1MDQ0MCBcdTA0NTYgXHUwNDQxXHUwNDQzXHUwNDNDXHUwNDQzIFx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQzMlx1MDQzQVx1MDQzOC5gKTtcclxuICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiYWN0aW9uXCI7XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG5cclxuICBpZiAodGlsZS50eXBlID09PSBcImphY2twb3RcIikge1xyXG4gICAgY29uc3QgcHJpemUgPSBNYXRoLm1heCgwLCBzdGF0ZS5qYWNrcG90UG9vbCA/PyAwKTtcclxuICAgIGlmIChwcml6ZSA+IDApIHtcclxuICAgICAgY29uc3Qgd29uID0gdGVtcGxlUGF5b3V0KGdwLCBwcml6ZSk7XHJcbiAgICAgIGdwLmNhc2ggKz0gd29uLmFtb3VudDtcclxuICAgICAgLy8gQSBjdXJzZWQgcGxheWVyJ3MgbG9zdCAxNSUgc3RheXMgaW4gdGhlIHBvb2wgZm9yIHRoZSBuZXh0IHdpbm5lci5cclxuICAgICAgc3RhdGUuamFja3BvdFBvb2wgPSBNYXRoLm1heCgwLCBwcml6ZSAtIHdvbi5hbW91bnQpO1xyXG4gICAgICBhZGRMb2coXHJcbiAgICAgICAgc3RhdGUsXHJcbiAgICAgICAgXCJldmVudFwiLFxyXG4gICAgICAgIHN0YXRlLmphY2twb3RQb29sID4gMFxyXG4gICAgICAgICAgPyBgJHtncC51c2VybmFtZX0gXHUwNDM3XHUwNDMwXHUwNDMxXHUwNDM4XHUwNDQwXHUwNDMwXHUwNDU0IFx1MDQzNFx1MDQzNlx1MDQzNVx1MDQzQVx1MDQzRlx1MDQzRVx1MDQ0MiAke2ZtdFVzZCh3b24uYW1vdW50KX0ke3dvbi5ub3RlfSEgXHUwNDIzIFx1MDQ0NFx1MDQzRVx1MDQzRFx1MDQzNFx1MDQ1NiBcdTA0M0JcdTA0MzhcdTA0NDhcdTA0MzBcdTA0NTRcdTA0NDJcdTA0NENcdTA0NDFcdTA0NEYgJHtmbXRVc2Qoc3RhdGUuamFja3BvdFBvb2wpfS5gXHJcbiAgICAgICAgICA6IGAke2dwLnVzZXJuYW1lfSBcdTA0MzdcdTA0MzBcdTA0MzFcdTA0MzhcdTA0NDBcdTA0MzBcdTA0NTQgXHUwNDM0XHUwNDM2XHUwNDM1XHUwNDNBXHUwNDNGXHUwNDNFXHUwNDQyICR7Zm10VXNkKHdvbi5hbW91bnQpfSR7d29uLm5vdGV9ISBcdTA0MUZcdTA0NDBcdTA0MzhcdTA0MzdcdTA0M0VcdTA0MzJcdTA0MzhcdTA0MzkgXHUwNDQ0XHUwNDNFXHUwNDNEXHUwNDM0IFx1MDQzRVx1MDQzMVx1MDQzRFx1MDQ0M1x1MDQzQlx1MDQzNVx1MDQzRFx1MDQzRS5gLFxyXG4gICAgICApO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgYWRkTG9nKHN0YXRlLCBcImV2ZW50XCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0M0ZcdTA0M0VcdTA0NDJcdTA0NDBcdTA0MzBcdTA0M0ZcdTA0M0JcdTA0NEZcdTA0NTQgXHUwNDNEXHUwNDMwIFx1MDQxNFx1MDQzNlx1MDQzNVx1MDQzQVx1MDQzRlx1MDQzRVx1MDQ0MiwgXHUwNDMwXHUwNDNCXHUwNDM1IFx1MDQzRlx1MDQ0MFx1MDQzOFx1MDQzN1x1MDQzRVx1MDQzMlx1MDQzOFx1MDQzOSBcdTA0NDRcdTA0M0VcdTA0M0RcdTA0MzQgXHUwNDNGXHUwNDNFXHUwNDNBXHUwNDM4IFx1MDQzRlx1MDQzRVx1MDQ0MFx1MDQzRVx1MDQzNlx1MDQzRFx1MDQ1Nlx1MDQzOS5gKTtcclxuICAgIH1cclxuICAgIGlmIChzdGF0ZS50dXJuUGhhc2UgIT09IFwiZmluaXNoZWRcIikge1xyXG4gICAgICBzdGF0ZS50dXJuUGhhc2UgPSBpc0RvdWJsZSAmJiAhZ3AuaW5KYWlsID8gXCJyb2xsXCIgOiBcImVuZF90dXJuXCI7XHJcbiAgICB9XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG5cclxuICBpZiAodGlsZS50eXBlID09PSBcImphaWxcIiAmJiBvbGRQb3MgIT09IDEzKSB7XHJcbiAgICBjb25zdCBwYWlkID0gc3BlbmRBdmFpbGFibGVDYXNoKGdwLCBKQUlMX1ZJU0lUX0ZFRSk7XHJcbiAgICBhZGRMb2coXHJcbiAgICAgIHN0YXRlLFxyXG4gICAgICBcImV2ZW50XCIsXHJcbiAgICAgIGAke2dwLnVzZXJuYW1lfSBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDdcdTA0NDNcdTA0NTQgXHUwNDQ4XHUwNDQyXHUwNDQwXHUwNDMwXHUwNDQ0IFx1MDQzN1x1MDQzMCBcdTA0MzdcdTA0NDNcdTA0M0ZcdTA0MzhcdTA0M0RcdTA0M0FcdTA0NDMgXHUwNDQzIFx1MDQxMidcdTA0NEZcdTA0MzdcdTA0M0RcdTA0MzhcdTA0NDZcdTA0NTY6ICR7Zm10VXNkKHBhaWQpfSBcdTA0MzcgJHtmbXRVc2QoSkFJTF9WSVNJVF9GRUUpfS5gLFxyXG4gICAgKTtcclxuICAgIGNoZWNrQmFua3J1cHRjeShzdGF0ZSwgZ3ApO1xyXG4gICAgaWYgKHN0YXRlLnR1cm5QaGFzZSAhPT0gXCJmaW5pc2hlZFwiKSBzdGF0ZS50dXJuUGhhc2UgPSBpc0RvdWJsZSA/IFwicm9sbFwiIDogXCJlbmRfdHVyblwiO1xyXG4gICAgcmV0dXJuO1xyXG4gIH1cclxuXHJcbiAgaWYgKHRpbGUudHlwZSA9PT0gXCJnb190b19qYWlsXCIpIHtcclxuICAgIGdwLnBvc2l0aW9uID0gMTM7XHJcbiAgICBncC5pbkphaWwgPSB0cnVlO1xyXG4gICAgZ3AuamFpbFR1cm5zID0gMDtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJldmVudFwiLCBgJHtncC51c2VybmFtZX0gXHUwNDMyXHUwNDU2XHUwNDM0XHUwNDNGXHUwNDQwXHUwNDMwXHUwNDMyXHUwNDNCXHUwNDRGXHUwNDU0XHUwNDQyXHUwNDRDXHUwNDQxXHUwNDRGIFx1MDQzNFx1MDQzRSBcdTA0MTInXHUwNDRGXHUwNDM3XHUwNDNEXHUwNDM4XHUwNDQ2XHUwNDU2IWApO1xyXG4gICAgc3RhdGUudHVyblBoYXNlID0gXCJlbmRfdHVyblwiO1xyXG4gICAgcmV0dXJuO1xyXG4gIH1cclxuXHJcbiAgaWYgKHRpbGUudHlwZSA9PT0gXCJ0YXhcIikge1xyXG4gICAgYWRkTG9nKHN0YXRlLCBcInJlbnRcIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQzQ1x1MDQzMFx1MDQ1NCBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDJcdTA0MzhcdTA0NDJcdTA0MzggXHUwNDFGXHUwNDNFXHUwNDM0XHUwNDMwXHUwNDQyXHUwNDNFXHUwNDNBICR7Zm10VXNkKHRpbGUucHJpY2UpfS4gXHUwNDFGXHUwNDU2XHUwNDM0XHUwNDQyXHUwNDMyXHUwNDM1XHUwNDQwXHUwNDM0XHUwNDU2XHUwNDQyXHUwNDRDIFx1MDQzRVx1MDQzRlx1MDQzQlx1MDQzMFx1MDQ0Mlx1MDQ0My5gKTtcclxuICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiYWN0aW9uXCI7XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG5cclxuICBpZiAodGlsZS50eXBlID09PSBcImNoYW5jZVwiIHx8IHRpbGUudHlwZSA9PT0gXCJldmVudFwiKSB7XHJcbiAgICBjb25zdCBwZW5kaW5nQ2hvaWNlID0geyBwbGF5ZXJJZDogZ3AuaWQsIGNhcmRLZXlzOiBzaHVmZmxlZEV2ZW50Q2FyZEtleXMoKSB9O1xyXG4gICAgc3RhdGUucGVuZGluZ0V2ZW50Q2FyZENob2ljZSA9IHBlbmRpbmdDaG9pY2U7XHJcbiAgICBzdGF0ZS50dXJuUGhhc2UgPSBcImV2ZW50X2NhcmRfY2hvaWNlXCI7XHJcbiAgICBpZiAoZ3AuaXNCb3QpIHtcclxuICAgICAgY29uc3QgY2hvaWNlU2xvdCA9IE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIHBlbmRpbmdDaG9pY2UuY2FyZEtleXMubGVuZ3RoKTtcclxuICAgICAgY2hvb3NlRXZlbnRDYXJkRm9yUGxheWVyKHN0YXRlLCBncCwgY2hvaWNlU2xvdCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBhZGRMb2coc3RhdGUsIFwiZXZlbnRcIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQzRVx1MDQzMVx1MDQzOFx1MDQ0MFx1MDQzMFx1MDQ1NCBcdTA0M0VcdTA0MzRcdTA0M0RcdTA0NDMgXHUwNDM3IFx1MDQzRidcdTA0NEZcdTA0NDJcdTA0MzggXHUwNDM3XHUwNDMwXHUwNDNBXHUwNDQwXHUwNDM4XHUwNDQyXHUwNDM4XHUwNDQ1IFx1MDQzQVx1MDQzMFx1MDQ0MFx1MDQ0Mlx1MDQzRVx1MDQzQSBcdTA0MUZcdTA0M0VcdTA0MzRcdTA0NTZcdTA0NTcuYCk7XHJcbiAgICB9XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG5cclxuICBpZiAodGlsZS50eXBlID09PSBcInByb3BlcnR5XCIgfHwgdGlsZS50eXBlID09PSBcInJhaWxyb2FkXCIgfHwgdGlsZS50eXBlID09PSBcInV0aWxpdHlcIikge1xyXG4gICAgaWYgKHRpbGUub3duZXJQbGF5ZXJJZCA9PT0gbnVsbCkge1xyXG4gICAgICBhZGRMb2coc3RhdGUsIFwic3lzdGVtXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0MzRcdTA0NDNcdTA0M0NcdTA0MzBcdTA0NTQgXHUwNDNEXHUwNDMwXHUwNDM0IFx1MDQzQVx1MDQ0M1x1MDQzRlx1MDQ1Nlx1MDQzMlx1MDQzQlx1MDQzNVx1MDQ0RSBcdTAwQUIke3RpbGVMYWJlbCh0aWxlKX1cdTAwQkIuYCk7XHJcbiAgICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiYWN0aW9uXCI7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0aWxlLm93bmVyUGxheWVySWQgIT09IGdwLmlkICYmICF0aWxlLmlzTW9ydGdhZ2VkKSB7XHJcbiAgICAgIGNvbnN0IG93bmVyID0gc3RhdGUucGxheWVycy5maW5kKChwKSA9PiBwLmlkID09PSB0aWxlLm93bmVyUGxheWVySWQpO1xyXG4gICAgICBjb25zdCByZW50ID0gY2FsY3VsYXRlUmVudChzdGF0ZS5ib2FyZCwgdGlsZSwgc3VtKTtcclxuICAgICAgaWYgKG93bmVyICYmICFvd25lci5pc0JhbmtydXB0ICYmIHJlbnQgPiAwKSB7XHJcbiAgICAgICAgYWRkTG9nKHN0YXRlLCBcInJlbnRcIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQzQ1x1MDQzMFx1MDQ1NCBcdTA0NDFcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDJcdTA0MzhcdTA0NDJcdTA0MzggXHUwNDNFXHUwNDQwXHUwNDM1XHUwNDNEXHUwNDM0XHUwNDQzICR7Zm10VXNkKHJlbnQpfSBcdTA0MzNcdTA0NDBcdTA0MzBcdTA0MzJcdTA0NDZcdTA0NEUgJHtvd25lci51c2VybmFtZX0uIFx1MDQxRlx1MDQ1Nlx1MDQzNFx1MDQ0Mlx1MDQzMlx1MDQzNVx1MDQ0MFx1MDQzNFx1MDQ1Nlx1MDQ0Mlx1MDQ0QyBcdTA0M0VcdTA0M0ZcdTA0M0JcdTA0MzBcdTA0NDJcdTA0NDMuYCk7XHJcbiAgICAgICAgc3RhdGUudHVyblBoYXNlID0gXCJhY3Rpb25cIjtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgIH1cclxuICB9XHJcblxyXG4gIGlmIChzdGF0ZS50dXJuUGhhc2UgIT09IFwiZmluaXNoZWRcIikge1xyXG4gICAgaWYgKGlzRG91YmxlICYmICFncC5pbkphaWwpIHtcclxuICAgICAgYWRkTG9nKHN0YXRlLCBcInJvbGxcIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQ0OVx1MDQzNSBcdTA0NDBcdTA0MzBcdTA0MzcgXHUwNDQ1XHUwNDNFXHUwNDM0XHUwNDM4XHUwNDQyXHUwNDRDIChcdTA0MzRcdTA0NDNcdTA0MzFcdTA0M0JcdTA0NEMgJHtkMX06JHtkMn0pIWApO1xyXG4gICAgICBzdGF0ZS50dXJuUGhhc2UgPSBcInJvbGxcIjtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiZW5kX3R1cm5cIjtcclxuICAgIH1cclxuICB9XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBwbGFjZUNhc2lub0JldChcclxuICBzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLFxyXG4gIGdwOiBTdG9yZWRHYW1lUGxheWVyLFxyXG4gIGNvbG9yOiBDYXNpbm9Db2xvcixcclxuICBhbW91bnQ6IG51bWJlcixcclxuKTogeyBvazogYm9vbGVhbjsgZXJyb3I/OiBzdHJpbmcgfSB7XHJcbiAgaWYgKHN0YXRlLnR1cm5QaGFzZSAhPT0gXCJhY3Rpb25cIiB8fCBzdGF0ZS5ib2FyZFtncC5wb3NpdGlvbl0/LnR5cGUgIT09IFwiY2FzaW5vXCIpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiWW91IGFyZSBub3QgY2hvb3NpbmcgYSBjYXNpbm8gYmV0XCIgfTtcclxuICB9XHJcbiAgaWYgKCFOdW1iZXIuaXNTYWZlSW50ZWdlcihhbW91bnQpIHx8IGFtb3VudCA8IDEgfHwgYW1vdW50ID4gQ0FTSU5PX01BWF9CRVQpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IGBcdTA0MjFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0FcdTA0MzAgXHUwNDNDXHUwNDMwXHUwNDU0IFx1MDQzMVx1MDQ0M1x1MDQ0Mlx1MDQzOCBcdTA0MzJcdTA0NTZcdTA0MzQgMSBcdTA0MzRcdTA0M0UgJHtmbXRVc2QoQ0FTSU5PX01BWF9CRVQpfWAgfTtcclxuICB9XHJcbiAgaWYgKCFbXCJyZWRcIiwgXCJibGFja1wiLCBcImdyZWVuXCJdLmluY2x1ZGVzKGNvbG9yKSkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MUVcdTA0MzFcdTA0MzVcdTA0NDBcdTA0NTZcdTA0NDJcdTA0NEMgXHUwNDQ3XHUwNDM1XHUwNDQwXHUwNDMyXHUwNDNFXHUwNDNEXHUwNDM4XHUwNDM5LCBcdTA0NDdcdTA0M0VcdTA0NDBcdTA0M0RcdTA0MzhcdTA0MzkgXHUwNDMwXHUwNDMxXHUwNDNFIFx1MDQzN1x1MDQzNVx1MDQzQlx1MDQzNVx1MDQzRFx1MDQzOFx1MDQzOSBcdTA0M0FcdTA0M0VcdTA0M0JcdTA0NTZcdTA0NDBcIiB9O1xyXG4gIH1cclxuICBpZiAoZ3AuY2FzaCA8IGFtb3VudCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MURcdTA0MzVcdTA0MzRcdTA0M0VcdTA0NDFcdTA0NDJcdTA0MzBcdTA0NDJcdTA0M0RcdTA0NENcdTA0M0UgXHUwNDMzXHUwNDNFXHUwNDQyXHUwNDU2XHUwNDMyXHUwNDNBXHUwNDM4IFx1MDQzNFx1MDQzQlx1MDQ0RiBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0FcdTA0MzhcIiB9O1xyXG4gIH1cclxuXHJcbiAgY29uc3QgcmVzdWx0ID0gKFtcInJlZFwiLCBcImJsYWNrXCIsIFwiZ3JlZW5cIl0gYXMgQ2FzaW5vQ29sb3JbXSlbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMyldO1xyXG4gIGNvbnN0IGNvbG9yTmFtZXM6IFJlY29yZDxDYXNpbm9Db2xvciwgc3RyaW5nPiA9IHsgcmVkOiBcIlx1MDQ0N1x1MDQzNVx1MDQ0MFx1MDQzMlx1MDQzRVx1MDQzRFx1MDQzNVwiLCBibGFjazogXCJcdTA0NDdcdTA0M0VcdTA0NDBcdTA0M0RcdTA0MzVcIiwgZ3JlZW46IFwiXHUwNDM3XHUwNDM1XHUwNDNCXHUwNDM1XHUwNDNEXHUwNDM1XCIgfTtcclxuICBpZiAoIXNwZW5kQ2FzaChncCwgYW1vdW50KSkgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MURcdTA0MzVcdTA0MzRcdTA0M0VcdTA0NDFcdTA0NDJcdTA0MzBcdTA0NDJcdTA0M0RcdTA0NENcdTA0M0UgXHUwNDMzXHUwNDNFXHUwNDQyXHUwNDU2XHUwNDMyXHUwNDNBXHUwNDM4IFx1MDQzNFx1MDQzQlx1MDQ0RiBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0FcdTA0MzhcIiB9O1xyXG5cclxuICBpZiAocmVzdWx0ID09PSBjb2xvcikge1xyXG4gICAgY29uc3QgcGF5b3V0ID0gdGVtcGxlUGF5b3V0KGdwLCBhbW91bnQgKiAocmVzdWx0ID09PSBcImdyZWVuXCIgPyAzIDogMikpO1xyXG4gICAgZ3AuY2FzaCArPSBwYXlvdXQuYW1vdW50O1xyXG4gICAgYWRkTG9nKFxyXG4gICAgICBzdGF0ZSxcclxuICAgICAgXCJldmVudFwiLFxyXG4gICAgICBgJHtncC51c2VybmFtZX0gXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDMyXHUwNDM4XHUwNDQyXHUwNDRDICR7Zm10VXNkKGFtb3VudCl9IFx1MDQzRFx1MDQzMCAke2NvbG9yTmFtZXNbY29sb3JdfS4gXHUwNDEyXHUwNDM4XHUwNDNGXHUwNDMwXHUwNDNCXHUwNDNFICR7Y29sb3JOYW1lc1tyZXN1bHRdfSBcdTIwMTQgXHUwNDMyXHUwNDM4XHUwNDNGXHUwNDNCXHUwNDMwXHUwNDQyXHUwNDMwICR7Zm10VXNkKHBheW91dC5hbW91bnQpfSR7cGF5b3V0Lm5vdGV9LmAsXHJcbiAgICApO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBhZGRMb2coXHJcbiAgICAgIHN0YXRlLFxyXG4gICAgICBcImV2ZW50XCIsXHJcbiAgICAgIGAke2dwLnVzZXJuYW1lfSBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0MzhcdTA0NDJcdTA0NEMgJHtmbXRVc2QoYW1vdW50KX0gXHUwNDNEXHUwNDMwICR7Y29sb3JOYW1lc1tjb2xvcl19LiBcdTA0MTJcdTA0MzhcdTA0M0ZcdTA0MzBcdTA0M0JcdTA0M0UgJHtjb2xvck5hbWVzW3Jlc3VsdF19IFx1MjAxNCBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0FcdTA0MzAgXHUwNDNGXHUwNDQwXHUwNDNFXHUwNDMzXHUwNDQwXHUwNDMwXHUwNDNCXHUwNDMwLmAsXHJcbiAgICApO1xyXG4gIH1cclxuXHJcbiAgY2hlY2tCYW5rcnVwdGN5KHN0YXRlLCBncCk7XHJcbiAgaWYgKChzdGF0ZS50dXJuUGhhc2UgYXMgc3RyaW5nKSAhPT0gXCJmaW5pc2hlZFwiKSB7XHJcbiAgICBjb25zdCBpc0RvdWJsZSA9IHN0YXRlLmxhc3REaWNlLmxlbmd0aCA9PT0gMiAmJiBzdGF0ZS5sYXN0RGljZVswXSA9PT0gc3RhdGUubGFzdERpY2VbMV07XHJcbiAgICBzdGF0ZS50dXJuUGhhc2UgPSBpc0RvdWJsZSAmJiAhZ3AuaW5KYWlsID8gXCJyb2xsXCIgOiBcImVuZF90dXJuXCI7XHJcbiAgfVxyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBidXlDdXJyZW50VGlsZShzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBncDogU3RvcmVkR2FtZVBsYXllcik6IHsgb2s6IGJvb2xlYW47IGVycm9yPzogc3RyaW5nIH0ge1xyXG4gIGNvbnN0IHRpbGUgPSBzdGF0ZS5ib2FyZFtncC5wb3NpdGlvbl07XHJcbiAgaWYgKCF0aWxlIHx8ICFbXCJwcm9wZXJ0eVwiLCBcInJhaWxyb2FkXCIsIFwidXRpbGl0eVwiXS5pbmNsdWRlcyh0aWxlLnR5cGUpKSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlRoaXMgdGlsZSBjYW5ub3QgYmUgcHVyY2hhc2VkXCIgfTtcclxuICB9XHJcbiAgaWYgKHRpbGUub3duZXJQbGF5ZXJJZCAhPT0gbnVsbCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJUaWxlIGlzIGFscmVhZHkgb3duZWRcIiB9O1xyXG4gIH1cclxuICBpZiAoZ3AuY2FzaCA8IHRpbGUucHJpY2UpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDFEXHUwNDM1XHUwNDM0XHUwNDNFXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDQyXHUwNDNEXHUwNDRDXHUwNDNFIFx1MDQzM1x1MDQzRVx1MDQ0Mlx1MDQ1Nlx1MDQzMlx1MDQzQVx1MDQzOC4gXHUwNDFFXHUwNDQ0XHUwNDNFXHUwNDQwXHUwNDNDXHUwNDU2XHUwNDQyXHUwNDRDIFx1MDQzMVx1MDQzMFx1MDQzRFx1MDQzQVx1MDQ1Nlx1MDQzMlx1MDQ0MVx1MDQ0Q1x1MDQzQVx1MDQzOFx1MDQzOSBcdTA0M0FcdTA0NDBcdTA0MzVcdTA0MzRcdTA0MzhcdTA0NDIgXHUwNDMwXHUwNDMxXHUwNDNFIFx1MDQzMlx1MDQzOFx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQzMlx1MDQ0Mlx1MDQzNSBcdTA0M0RcdTA0MzAgXHUwNDMwXHUwNDQzXHUwNDNBXHUwNDQ2XHUwNDU2XHUwNDNFXHUwNDNELlwiIH07XHJcbiAgfVxyXG5cclxuICBpZiAoIXNwZW5kQ2FzaChncCwgdGlsZS5wcmljZSkpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDFEXHUwNDM1XHUwNDM0XHUwNDNFXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDQyXHUwNDNEXHUwNDRDXHUwNDNFIFx1MDQzM1x1MDQzRVx1MDQ0Mlx1MDQ1Nlx1MDQzMlx1MDQzQVx1MDQzOCBcdTA0MzRcdTA0M0JcdTA0NEYgXHUwNDNBXHUwNDQzXHUwNDNGXHUwNDU2XHUwNDMyXHUwNDNCXHUwNDU2XCIgfTtcclxuICB9XHJcbiAgdGlsZS5vd25lclBsYXllcklkID0gZ3AuaWQ7XHJcbiAgYWRkTG9nKHN0YXRlLCBcImJ1eVwiLCBgJHtncC51c2VybmFtZX0gXHUwNDNBXHUwNDQzXHUwNDNGXHUwNDQzXHUwNDU0IFx1MDBBQiR7dGlsZUxhYmVsKHRpbGUpfVx1MDBCQiBcdTA0MzdcdTA0MzAgJHtmbXRVc2QodGlsZS5wcmljZSl9LmApO1xyXG5cclxuICBjb25zdCBpc0RvdWJsZSA9IHN0YXRlLmxhc3REaWNlLmxlbmd0aCA9PT0gMiAmJiBzdGF0ZS5sYXN0RGljZVswXSA9PT0gc3RhdGUubGFzdERpY2VbMV07XHJcbiAgaWYgKGlzRG91YmxlICYmICFncC5pbkphaWwpIHtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJyb2xsXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0NDlcdTA0MzUgXHUwNDQwXHUwNDMwXHUwNDM3IFx1MDQ0NVx1MDQzRVx1MDQzNFx1MDQzOFx1MDQ0Mlx1MDQ0Qy5gKTtcclxuICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwicm9sbFwiO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBzdGF0ZS50dXJuUGhhc2UgPSBcImVuZF90dXJuXCI7XHJcbiAgfVxyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBzdGFydEF1Y3Rpb24oc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSwgdGlsZUluZGV4OiBudW1iZXIpOiB7IG9rOiBib29sZWFuOyBlcnJvcj86IHN0cmluZyB9IHtcclxuICBjb25zdCB0aWxlID0gc3RhdGUuYm9hcmRbdGlsZUluZGV4XTtcclxuICBpZiAoIXRpbGUgfHwgdGlsZS5vd25lclBsYXllcklkICE9PSBudWxsIHx8IHRpbGUucHJpY2UgPD0gMCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJUaWxlIGNhbm5vdCBiZSBhdWN0aW9uZWRcIiB9O1xyXG4gIH1cclxuICBjb25zdCBzdGFydFByaWNlID0gTWF0aC5tYXgoMjAwMDAsIE1hdGguZmxvb3IodGlsZS5wcmljZSAqIDAuNCkpO1xyXG4gIGNvbnN0IG1pbkluY3JlbWVudCA9IDIwMDAwO1xyXG4gIHN0YXRlLmFjdGl2ZUF1Y3Rpb24gPSB7XHJcbiAgICB0aWxlSW5kZXg6IHRpbGUuaW5kZXgsXHJcbiAgICB0aWxlS2V5OiB0aWxlLmtleSxcclxuICAgIGN1cnJlbnRCaWQ6IHN0YXJ0UHJpY2UsXHJcbiAgICBoaWdoZXN0QmlkZGVySWQ6IG51bGwsXHJcbiAgICBoaWdoZXN0QmlkZGVyTmFtZTogbnVsbCxcclxuICAgIG1pbkluY3JlbWVudCxcclxuICAgIGVuZHNBdDogbmV3IERhdGUoRGF0ZS5ub3coKSArIDMwXzAwMCkudG9JU09TdHJpbmcoKSxcclxuICB9O1xyXG4gIHN0YXRlLnR1cm5QaGFzZSA9IFwiYXVjdGlvblwiO1xyXG4gIGFkZExvZyhzdGF0ZSwgXCJhdWN0aW9uXCIsIGBcdTA0MjFcdTA0NDJcdTA0MzBcdTA0NDBcdTA0NDJcdTA0NDNcdTA0MzJcdTA0MzBcdTA0MzIgXHUwNDMwXHUwNDQzXHUwNDNBXHUwNDQ2XHUwNDU2XHUwNDNFXHUwNDNEIFx1MDQzN1x1MDQzMCBcdTAwQUIke3RpbGVMYWJlbCh0aWxlKX1cdTAwQkIgXHUwNDMyXHUwNDU2XHUwNDM0ICR7Zm10VXNkKHN0YXJ0UHJpY2UpfSFgKTtcclxuXHJcbiAgY29uc3QgYm90cyA9IHN0YXRlLnBsYXllcnMuZmlsdGVyKChwKSA9PiBwLmlzQm90ICYmICFwLmlzQmFua3J1cHQgJiYgcC5jYXNoID49IHN0YXJ0UHJpY2UgKyBtaW5JbmNyZW1lbnQpO1xyXG4gIGlmIChib3RzLmxlbmd0aCA+IDApIHtcclxuICAgIGNvbnN0IGJpZGRlciA9IGJvdHNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogYm90cy5sZW5ndGgpXTtcclxuICAgIGNvbnN0IGJvdEJpZCA9IE1hdGgubWluKE1hdGguZmxvb3IodGlsZS5wcmljZSAqIDAuOCksIHN0YXJ0UHJpY2UgKyBtaW5JbmNyZW1lbnQpO1xyXG4gICAgaWYgKGJpZGRlci5jYXNoID49IGJvdEJpZCkge1xyXG4gICAgICBzdGF0ZS5hY3RpdmVBdWN0aW9uLmN1cnJlbnRCaWQgPSBib3RCaWQ7XHJcbiAgICAgIHN0YXRlLmFjdGl2ZUF1Y3Rpb24uaGlnaGVzdEJpZGRlcklkID0gYmlkZGVyLmlkO1xyXG4gICAgICBzdGF0ZS5hY3RpdmVBdWN0aW9uLmhpZ2hlc3RCaWRkZXJOYW1lID0gYmlkZGVyLnVzZXJuYW1lO1xyXG4gICAgICBhZGRMb2coc3RhdGUsIFwiYXVjdGlvblwiLCBgJHtiaWRkZXIudXNlcm5hbWV9IFx1MDQ0MFx1MDQzRVx1MDQzMVx1MDQzOFx1MDQ0Mlx1MDQ0QyBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0FcdTA0NDMgJHtmbXRVc2QoYm90QmlkKX0uYCk7XHJcbiAgICB9XHJcbiAgfVxyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBwbGFjZUJpZChcclxuICBzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLFxyXG4gIGJpZGRlcjogU3RvcmVkR2FtZVBsYXllcixcclxuICBhbW91bnQ6IG51bWJlcixcclxuKTogeyBvazogYm9vbGVhbjsgZXJyb3I/OiBzdHJpbmcgfSB7XHJcbiAgY29uc3QgYXVjdGlvbiA9IHN0YXRlLmFjdGl2ZUF1Y3Rpb247XHJcbiAgaWYgKCFhdWN0aW9uIHx8IHN0YXRlLnR1cm5QaGFzZSAhPT0gXCJhdWN0aW9uXCIpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiTm8gYWN0aXZlIGF1Y3Rpb25cIiB9O1xyXG4gIH1cclxuICBjb25zdCBtaW5SZXF1aXJlZCA9IGF1Y3Rpb24uaGlnaGVzdEJpZGRlcklkID8gYXVjdGlvbi5jdXJyZW50QmlkICsgYXVjdGlvbi5taW5JbmNyZW1lbnQgOiBhdWN0aW9uLmN1cnJlbnRCaWQ7XHJcbiAgaWYgKGFtb3VudCA8IG1pblJlcXVpcmVkKSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBgXHUwNDFDXHUwNDU2XHUwNDNEXHUwNDU2XHUwNDNDXHUwNDMwXHUwNDNCXHUwNDRDXHUwNDNEXHUwNDMwIFx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQzMlx1MDQzQVx1MDQzMDogJHtmbXRVc2QobWluUmVxdWlyZWQpfWAgfTtcclxuICB9XHJcbiAgaWYgKGJpZGRlci5jYXNoIDwgYW1vdW50KSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlx1MDQxRFx1MDQzNVx1MDQzNFx1MDQzRVx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQ0Mlx1MDQzRFx1MDQ0Q1x1MDQzRSBcdTA0MzNcdTA0M0VcdTA0NDJcdTA0NTZcdTA0MzJcdTA0M0FcdTA0MzggXHUwNDM0XHUwNDNCXHUwNDRGIFx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQzMlx1MDQzQVx1MDQzOFwiIH07XHJcbiAgfVxyXG5cclxuICBhdWN0aW9uLmN1cnJlbnRCaWQgPSBhbW91bnQ7XHJcbiAgYXVjdGlvbi5oaWdoZXN0QmlkZGVySWQgPSBiaWRkZXIuaWQ7XHJcbiAgYXVjdGlvbi5oaWdoZXN0QmlkZGVyTmFtZSA9IGJpZGRlci51c2VybmFtZTtcclxuICBhZGRMb2coc3RhdGUsIFwiYXVjdGlvblwiLCBgJHtiaWRkZXIudXNlcm5hbWV9IFx1MDQzRlx1MDQ1Nlx1MDQzNFx1MDQzRFx1MDQ1Nlx1MDQzQ1x1MDQzMFx1MDQ1NCBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0M0FcdTA0NDMgXHUwNDM0XHUwNDNFICR7Zm10VXNkKGFtb3VudCl9IWApO1xyXG5cclxuICAvLyBTdHJvbmcgYm90cyBhbnN3ZXIgYSBwZXJzb24ncyBiaWQgd2hpbGUgdGhlIHRpbGUgaXMgc3RpbGwgd29ydGggbW9yZSB0byB0aGVtLlxyXG4gIGNvbnN0IHRpbGUgPSBzdGF0ZS5ib2FyZFthdWN0aW9uLnRpbGVJbmRleF07XHJcbiAgaWYgKCFiaWRkZXIuaXNCb3QgJiYgdGlsZSkge1xyXG4gICAgY29uc3QgbmV4dCA9IGFtb3VudCArIGF1Y3Rpb24ubWluSW5jcmVtZW50O1xyXG4gICAgY29uc3Qgcml2YWwgPSBzdGF0ZS5wbGF5ZXJzXHJcbiAgICAgIC5maWx0ZXIoKHApID0+IGlzU3Ryb25nQm90KHApICYmICFwLmlzQmFua3J1cHQgJiYgcC5jYXNoID49IG5leHQgKyAxMDAwMDApXHJcbiAgICAgIC5tYXAoKHApID0+ICh7IHAsIHZhbHVlOiBzdHJvbmdCb3RUaWxlVmFsdWUoc3RhdGUsIHAsIHRpbGUpIH0pKVxyXG4gICAgICAuZmlsdGVyKChjKSA9PiBjLnZhbHVlID49IG5leHQpXHJcbiAgICAgIC5zb3J0KChhLCBiKSA9PiBiLnZhbHVlIC0gYS52YWx1ZSlbMF07XHJcbiAgICBpZiAocml2YWwpIHtcclxuICAgICAgYXVjdGlvbi5jdXJyZW50QmlkID0gbmV4dDtcclxuICAgICAgYXVjdGlvbi5oaWdoZXN0QmlkZGVySWQgPSByaXZhbC5wLmlkO1xyXG4gICAgICBhdWN0aW9uLmhpZ2hlc3RCaWRkZXJOYW1lID0gcml2YWwucC51c2VybmFtZTtcclxuICAgICAgYWRkTG9nKHN0YXRlLCBcImF1Y3Rpb25cIiwgYCR7cml2YWwucC51c2VybmFtZX0gXHUwNDNGXHUwNDM1XHUwNDQwXHUwNDM1XHUwNDMxXHUwNDM4XHUwNDMyXHUwNDMwXHUwNDU0OiAke2ZtdFVzZChuZXh0KX0uYCk7XHJcbiAgICB9XHJcbiAgfVxyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiByZXNvbHZlQWN0aXZlQXVjdGlvbihzdGF0ZTogU3RvcmVkUm9vbVN0YXRlKTogeyBvazogYm9vbGVhbjsgZXJyb3I/OiBzdHJpbmcgfSB7XHJcbiAgY29uc3QgYXVjdGlvbiA9IHN0YXRlLmFjdGl2ZUF1Y3Rpb247XHJcbiAgaWYgKCFhdWN0aW9uIHx8IHN0YXRlLnR1cm5QaGFzZSAhPT0gXCJhdWN0aW9uXCIpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiTm8gYWN0aXZlIGF1Y3Rpb25cIiB9O1xyXG4gIH1cclxuXHJcbiAgY29uc3QgdGlsZSA9IHN0YXRlLmJvYXJkW2F1Y3Rpb24udGlsZUluZGV4XTtcclxuICBpZiAoYXVjdGlvbi5oaWdoZXN0QmlkZGVySWQgIT09IG51bGwpIHtcclxuICAgIGNvbnN0IHdpbm5lciA9IHN0YXRlLnBsYXllcnMuZmluZCgocCkgPT4gcC5pZCA9PT0gYXVjdGlvbi5oaWdoZXN0QmlkZGVySWQpO1xyXG4gICAgaWYgKHdpbm5lciAmJiB0aWxlICYmIHNwZW5kQ2FzaCh3aW5uZXIsIGF1Y3Rpb24uY3VycmVudEJpZCkpIHtcclxuICAgICAgdGlsZS5vd25lclBsYXllcklkID0gd2lubmVyLmlkO1xyXG4gICAgICBhZGRMb2coc3RhdGUsIFwiYXVjdGlvblwiLCBgJHt3aW5uZXIudXNlcm5hbWV9IFx1MDQzMlx1MDQzOFx1MDQzM1x1MDQ0MFx1MDQzMFx1MDQ1NCBcdTA0MzBcdTA0NDNcdTA0M0FcdTA0NDZcdTA0NTZcdTA0M0VcdTA0M0QgXHUwNDM3XHUwNDMwICR7Zm10VXNkKGF1Y3Rpb24uY3VycmVudEJpZCl9IWApO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgYWRkTG9nKHN0YXRlLCBcImF1Y3Rpb25cIiwgYFx1MDQxMFx1MDQ0M1x1MDQzQVx1MDQ0Nlx1MDQ1Nlx1MDQzRVx1MDQzRCBcdTA0NDFcdTA0M0FcdTA0MzBcdTA0NDFcdTA0M0VcdTA0MzJcdTA0MzBcdTA0M0RcdTA0M0U6IFx1MDQzRlx1MDQzNVx1MDQ0MFx1MDQzNVx1MDQzQ1x1MDQzRVx1MDQzNlx1MDQzNVx1MDQ0Nlx1MDQ0QyBcdTA0MzFcdTA0NTZcdTA0M0JcdTA0NENcdTA0NDhcdTA0MzUgXHUwNDNEXHUwNDM1IFx1MDQzQ1x1MDQzMFx1MDQ1NCBcdTA0MzRcdTA0M0VcdTA0NDFcdTA0NDJcdTA0MzBcdTA0NDJcdTA0M0RcdTA0NENcdTA0M0UgXHUwNDMzXHUwNDNFXHUwNDQyXHUwNDU2XHUwNDMyXHUwNDNBXHUwNDM4LmApO1xyXG4gICAgfVxyXG4gIH0gZWxzZSB7XHJcbiAgICBhZGRMb2coc3RhdGUsIFwiYXVjdGlvblwiLCBgXHUwNDEwXHUwNDQzXHUwNDNBXHUwNDQ2XHUwNDU2XHUwNDNFXHUwNDNEIFx1MDQzN1x1MDQzMFx1MDQzMlx1MDQzNVx1MDQ0MFx1MDQ0OFx1MDQzNVx1MDQzRFx1MDQzRSBcdTA0MzFcdTA0MzVcdTA0MzcgXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDMyXHUwNDNFXHUwNDNBLmApO1xyXG4gIH1cclxuXHJcbiAgc3RhdGUuYWN0aXZlQXVjdGlvbiA9IG51bGw7XHJcbiAgc3RhdGUudHVyblBoYXNlID0gXCJlbmRfdHVyblwiO1xyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBidWlsZEhvdXNlT25UaWxlKFxyXG4gIHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsXHJcbiAgZ3A6IFN0b3JlZEdhbWVQbGF5ZXIsXHJcbiAgdGlsZUluZGV4OiBudW1iZXIsXHJcbik6IHsgb2s6IGJvb2xlYW47IGVycm9yPzogc3RyaW5nIH0ge1xyXG4gIGlmIChcclxuICAgIHN0YXRlLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkICE9PSBncC5pZCB8fFxyXG4gICAgc3RhdGUudHVyblBoYXNlID09PSBcIndhaXRpbmdcIiB8fFxyXG4gICAgc3RhdGUudHVyblBoYXNlID09PSBcImZpbmlzaGVkXCJcclxuICApIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDExXHUwNDQzXHUwNDM0XHUwNDQzXHUwNDMyXHUwNDMwXHUwNDQyXHUwNDM4IFx1MDQzQ1x1MDQzRVx1MDQzNlx1MDQzRFx1MDQzMCBcdTA0M0JcdTA0MzhcdTA0NDhcdTA0MzUgXHUwNDNGXHUwNDU2XHUwNDM0IFx1MDQ0N1x1MDQzMFx1MDQ0MSBcdTA0NDFcdTA0MzJcdTA0M0VcdTA0MzNcdTA0M0UgXHUwNDQ1XHUwNDNFXHUwNDM0XHUwNDQzXCIgfTtcclxuICB9XHJcbiAgaWYgKGdwLmxhc3RCdWlsZFR1cm5OdW1iZXIgPT09IHN0YXRlLnR1cm5OdW1iZXIpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDE3XHUwNDMwIFx1MDQzRVx1MDQzNFx1MDQzOFx1MDQzRCBcdTA0M0FcdTA0MzhcdTA0MzRcdTA0M0VcdTA0M0EgXHUwNDNDXHUwNDNFXHUwNDM2XHUwNDNEXHUwNDMwIFx1MDQzRlx1MDQzRVx1MDQzMVx1MDQ0M1x1MDQzNFx1MDQ0M1x1MDQzMlx1MDQzMFx1MDQ0Mlx1MDQzOCBcdTA0M0JcdTA0MzhcdTA0NDhcdTA0MzUgXHUwNDNFXHUwNDM0XHUwNDNEXHUwNDQzIFx1MDQ0NFx1MDQ1Nlx1MDQzQlx1MDQ1Nlx1MDQ0RS4gXHUwNDE0XHUwNDQzXHUwNDMxXHUwNDNCXHUwNDRDIFx1MDQzNFx1MDQzMFx1MDQ1NCBcdTA0NDlcdTA0MzUgXHUwNDNFXHUwNDM0XHUwNDNEXHUwNDQzLlwiIH07XHJcbiAgfVxyXG4gIGNvbnN0IHRpbGUgPSBzdGF0ZS5ib2FyZFt0aWxlSW5kZXhdO1xyXG4gIGlmICghdGlsZSB8fCB0aWxlLnR5cGUgIT09IFwicHJvcGVydHlcIiB8fCB0aWxlLm93bmVyUGxheWVySWQgIT09IGdwLmlkKSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlx1MDQxMlx1MDQzOCBcdTA0M0RcdTA0MzUgXHUwNDMyXHUwNDNFXHUwNDNCXHUwNDNFXHUwNDM0XHUwNDU2XHUwNDU0XHUwNDQyXHUwNDM1IFx1MDQ0Nlx1MDQ1Nlx1MDQ1NFx1MDQ0RSBcdTA0M0FcdTA0M0JcdTA0NTZcdTA0NDJcdTA0MzhcdTA0M0RcdTA0M0FcdTA0M0VcdTA0NEVcIiB9O1xyXG4gIH1cclxuICBpZiAodGlsZS5pc01vcnRnYWdlZCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MURcdTA0MzUgXHUwNDNDXHUwNDNFXHUwNDM2XHUwNDNEXHUwNDMwIFx1MDQzMVx1MDQ0M1x1MDQzNFx1MDQ0M1x1MDQzMlx1MDQzMFx1MDQ0Mlx1MDQzOCBcdTA0M0RcdTA0MzAgXHUwNDM3XHUwNDMwXHUwNDNBXHUwNDNCXHUwNDMwXHUwNDM0XHUwNDM1XHUwNDNEXHUwNDNFXHUwNDNDXHUwNDQzIFx1MDQzMVx1MDQ1Nlx1MDQzN1x1MDQzRFx1MDQzNVx1MDQ0MVx1MDQ1NlwiIH07XHJcbiAgfVxyXG4gIGlmICghb3duc0Z1bGxDb2xvckdyb3VwKHN0YXRlLmJvYXJkLCBncC5pZCwgdGlsZS5jb2xvckdyb3VwKSkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MjFcdTA0M0ZcdTA0M0VcdTA0NDdcdTA0MzBcdTA0NDJcdTA0M0FcdTA0NDMgXHUwNDM3XHUwNDMxXHUwNDM1XHUwNDQwXHUwNDU2XHUwNDQyXHUwNDRDIFx1MDQ0M1x1MDQ0MVx1MDQ1NiBcdTA0M0VcdTA0MzEnXHUwNDU0XHUwNDNBXHUwNDQyXHUwNDM4IFx1MDQ0Nlx1MDQ1Nlx1MDQ1NFx1MDQ1NyBcdTA0M0FcdTA0M0VcdTA0M0JcdTA0NENcdTA0M0VcdTA0NDBcdTA0M0VcdTA0MzJcdTA0M0VcdTA0NTcgXHUwNDMzXHUwNDQwXHUwNDQzXHUwNDNGXHUwNDM4XCIgfTtcclxuICB9XHJcbiAgaWYgKCFjYW5CdWlsZE9uTG93ZXN0R3JvdXBMZXZlbChzdGF0ZS5ib2FyZCwgdGlsZSkpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDExXHUwNDQzXHUwNDM0XHUwNDQzXHUwNDM5XHUwNDQyXHUwNDM1IFx1MDQ0MFx1MDQ1Nlx1MDQzMlx1MDQzRFx1MDQzRVx1MDQzQ1x1MDQ1Nlx1MDQ0MFx1MDQzRFx1MDQzRTogXHUwNDQxXHUwNDNGXHUwNDNFXHUwNDQ3XHUwNDMwXHUwNDQyXHUwNDNBXHUwNDQzIFx1MDQzRlx1MDQ1Nlx1MDQzNFx1MDQzMlx1MDQzOFx1MDQ0OVx1MDQ0M1x1MDQzOVx1MDQ0Mlx1MDQzNSBcdTA0M0VcdTA0MzEnXHUwNDU0XHUwNDNBXHUwNDQyIFx1MDQ1Nlx1MDQzNyBcdTA0M0RcdTA0MzBcdTA0MzlcdTA0M0RcdTA0MzhcdTA0MzZcdTA0NDdcdTA0MzhcdTA0M0MgXHUwNDQwXHUwNDU2XHUwNDMyXHUwNDNEXHUwNDM1XHUwNDNDIFx1MDQ0MyBcdTA0MzNcdTA0NDBcdTA0NDNcdTA0M0ZcdTA0NTZcIiB9O1xyXG4gIH1cclxuICBpZiAodGlsZS5ob3VzZXMgPj0gNSkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MTRcdTA0M0VcdTA0NDFcdTA0NEZcdTA0MzNcdTA0M0RcdTA0NDNcdTA0NDJcdTA0M0UgXHUwNDNDXHUwNDMwXHUwNDNBXHUwNDQxXHUwNDM4XHUwNDNDXHUwNDMwXHUwNDNCXHUwNDRDXHUwNDNEXHUwNDM4XHUwNDM5IDUgXHUwNDQwXHUwNDU2XHUwNDMyXHUwNDM1XHUwNDNEXHUwNDRDIFx1MDQ0NFx1MDQ1Nlx1MDQzQlx1MDQ1Nlx1MDQzOVwiIH07XHJcbiAgfVxyXG4gIGlmIChncC5jYXNoIDwgdGlsZS5ob3VzZUNvc3QpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IGBcdTA0MUZcdTA0M0VcdTA0NDJcdTA0NDBcdTA0NTZcdTA0MzFcdTA0M0RcdTA0M0UgJHtmbXRVc2QodGlsZS5ob3VzZUNvc3QpfSBcdTA0MzRcdTA0M0JcdTA0NEYgXHUwNDMxXHUwNDQzXHUwNDM0XHUwNDU2XHUwNDMyXHUwNDNEXHUwNDM4XHUwNDQ2XHUwNDQyXHUwNDMyXHUwNDMwIFx1MDQ0NFx1MDQ1Nlx1MDQzQlx1MDQ1Nlx1MDQ1N2AgfTtcclxuICB9XHJcblxyXG4gIGlmICghc3BlbmRDYXNoKGdwLCB0aWxlLmhvdXNlQ29zdCkpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IGBcdTA0MUZcdTA0M0VcdTA0NDJcdTA0NDBcdTA0NTZcdTA0MzFcdTA0M0RcdTA0M0UgJHtmbXRVc2QodGlsZS5ob3VzZUNvc3QpfSBcdTA0MzRcdTA0M0JcdTA0NEYgXHUwNDMxXHUwNDQzXHUwNDM0XHUwNDU2XHUwNDMyXHUwNDNEXHUwNDM4XHUwNDQ2XHUwNDQyXHUwNDMyXHUwNDMwIFx1MDQ0NFx1MDQ1Nlx1MDQzQlx1MDQ1Nlx1MDQ1N2AgfTtcclxuICB9XHJcbiAgdGlsZS5ob3VzZXMgKz0gMTtcclxuICBncC5sYXN0QnVpbGRUdXJuTnVtYmVyID0gc3RhdGUudHVybk51bWJlcjtcclxuICBhZGRMb2coc3RhdGUsIFwiYnV5XCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0MzFcdTA0NDNcdTA0MzRcdTA0NDNcdTA0NTQgXHUwNDQ0XHUwNDU2XHUwNDNCXHUwNDU2XHUwNDRFICR7dGlsZS5ob3VzZXN9IFx1MDQ0MFx1MDQ1Nlx1MDQzMlx1MDQzRFx1MDQ0RiBcdTA0M0RcdTA0MzAgXHUwMEFCJHt0aWxlTGFiZWwodGlsZSl9XHUwMEJCICgtJHtmbXRVc2QodGlsZS5ob3VzZUNvc3QpfSkuYCk7XHJcbiAgcmV0dXJuIHsgb2s6IHRydWUgfTtcclxufVxyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIHRvZ2dsZU1vcnRnYWdlVGlsZShcclxuICBzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLFxyXG4gIGdwOiBTdG9yZWRHYW1lUGxheWVyLFxyXG4gIHRpbGVJbmRleDogbnVtYmVyLFxyXG4pOiB7IG9rOiBib29sZWFuOyBlcnJvcj86IHN0cmluZyB9IHtcclxuICBjb25zdCB0aWxlID0gc3RhdGUuYm9hcmRbdGlsZUluZGV4XTtcclxuICBpZiAoIXRpbGUgfHwgdGlsZS5vd25lclBsYXllcklkICE9PSBncC5pZCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MTJcdTA0MzggXHUwNDNEXHUwNDM1IFx1MDQzMlx1MDQzRVx1MDQzQlx1MDQzRVx1MDQzNFx1MDQ1Nlx1MDQ1NFx1MDQ0Mlx1MDQzNSBcdTA0NDZcdTA0NTZcdTA0NTRcdTA0NEUgXHUwNDNBXHUwNDNCXHUwNDU2XHUwNDQyXHUwNDM4XHUwNDNEXHUwNDNBXHUwNDNFXHUwNDRFXCIgfTtcclxuICB9XHJcbiAgaWYgKHRpbGUuaG91c2VzID4gMCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJcdTA0MURcdTA0MzUgXHUwNDNDXHUwNDNFXHUwNDM2XHUwNDNEXHUwNDMwIFx1MDQzN1x1MDQzMFx1MDQzQVx1MDQzQlx1MDQzMFx1MDQ0MVx1MDQ0Mlx1MDQzOCBcdTA0MzBcdTA0M0FcdTA0NDJcdTA0MzhcdTA0MzIgXHUwNDU2XHUwNDM3IFx1MDQzRlx1MDQzRVx1MDQzMVx1MDQ0M1x1MDQzNFx1MDQzRVx1MDQzMlx1MDQzMFx1MDQzRFx1MDQzOFx1MDQzQ1x1MDQzOCBcdTA0NDRcdTA0NTZcdTA0M0JcdTA0NTZcdTA0NEZcdTA0M0NcdTA0MzhcIiB9O1xyXG4gIH1cclxuXHJcbiAgaWYgKCF0aWxlLmlzTW9ydGdhZ2VkKSB7XHJcbiAgICBjb25zdCBwYXlvdXQgPSBNYXRoLmZsb29yKHRpbGUucHJpY2UgKiAwLjUpO1xyXG4gICAgdGlsZS5pc01vcnRnYWdlZCA9IHRydWU7XHJcbiAgICBncC5jYXNoICs9IHBheW91dDtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJsb2FuXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0MzdcdTA0MzBcdTA0M0FcdTA0M0JcdTA0MzBcdTA0MzRcdTA0MzBcdTA0NTQgXHUwMEFCJHt0aWxlTGFiZWwodGlsZSl9XHUwMEJCIFx1MDQ1NiBcdTA0M0VcdTA0NDJcdTA0NDBcdTA0MzhcdTA0M0NcdTA0NDNcdTA0NTQgKyR7Zm10VXNkKHBheW91dCl9LmApO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBjb25zdCBjb3N0ID0gTWF0aC5jZWlsKHRpbGUucHJpY2UgKiAwLjU1KTtcclxuICAgIGlmIChncC5jYXNoIDwgY29zdCkge1xyXG4gICAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBgXHUwNDFGXHUwNDNFXHUwNDQyXHUwNDQwXHUwNDU2XHUwNDMxXHUwNDNEXHUwNDNFICR7Zm10VXNkKGNvc3QpfSBcdTA0MzRcdTA0M0JcdTA0NEYgXHUwNDMyXHUwNDM4XHUwNDNBXHUwNDQzXHUwNDNGXHUwNDQzIFx1MDQ1Nlx1MDQzNyBcdTA0MzdcdTA0MzBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0MzhgIH07XHJcbiAgICB9XHJcbiAgICB0aWxlLmlzTW9ydGdhZ2VkID0gZmFsc2U7XHJcbiAgICBpZiAoIXNwZW5kQ2FzaChncCwgY29zdCkpIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IGBcdTA0MUZcdTA0M0VcdTA0NDJcdTA0NDBcdTA0NTZcdTA0MzFcdTA0M0RcdTA0M0UgJHtmbXRVc2QoY29zdCl9IFx1MDQzNFx1MDQzQlx1MDQ0RiBcdTA0MzJcdTA0MzhcdTA0M0FcdTA0NDNcdTA0M0ZcdTA0NDMgXHUwNDU2XHUwNDM3IFx1MDQzN1x1MDQzMFx1MDQ0MVx1MDQ0Mlx1MDQzMFx1MDQzMlx1MDQzOGAgfTtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJsb2FuXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0MzJcdTA0MzhcdTA0M0FcdTA0NDNcdTA0M0ZcdTA0MzBcdTA0NTQgXHUwMEFCJHt0aWxlTGFiZWwodGlsZSl9XHUwMEJCIFx1MDQ1Nlx1MDQzNyBcdTA0MzdcdTA0MzBcdTA0NDFcdTA0NDJcdTA0MzBcdTA0MzJcdTA0MzggXHUwNDM3XHUwNDMwICR7Zm10VXNkKGNvc3QpfS5gKTtcclxuICB9XHJcbiAgcmV0dXJuIHsgb2s6IHRydWUgfTtcclxufVxyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIHRha2VMb2FuKFxyXG4gIHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsXHJcbiAgZ3A6IFN0b3JlZEdhbWVQbGF5ZXIsXHJcbiAgYW1vdW50OiBudW1iZXIsXHJcbiAgY3JlZGl0TGltaXQ6IG51bWJlcixcclxuKTogeyBvazogYm9vbGVhbjsgZXJyb3I/OiBzdHJpbmcgfSB7XHJcbiAgaWYgKGdwLmRlYnQgKyBhbW91bnQgPiBjcmVkaXRMaW1pdCkge1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogYFx1MDQxRlx1MDQzNVx1MDQ0MFx1MDQzNVx1MDQzMlx1MDQzOFx1MDQ0OVx1MDQzNVx1MDQzRFx1MDQzRSBcdTA0M0FcdTA0NDBcdTA0MzVcdTA0MzRcdTA0MzhcdTA0NDJcdTA0M0RcdTA0MzhcdTA0MzkgXHUwNDNCXHUwNDU2XHUwNDNDXHUwNDU2XHUwNDQyIChcdTA0MzRcdTA0M0VcdTA0NDFcdTA0NDJcdTA0NDNcdTA0M0ZcdTA0M0RcdTA0M0UgJHtmbXRVc2QoTWF0aC5tYXgoMCwgY3JlZGl0TGltaXQgLSBncC5kZWJ0KSl9KWAgfTtcclxuICB9XHJcbiAgZ3AuZGVidCArPSBhbW91bnQ7XHJcbiAgZ3AuY2FzaCArPSBhbW91bnQ7XHJcbiAgYWRkTG9nKHN0YXRlLCBcImxvYW5cIiwgYCR7Z3AudXNlcm5hbWV9IFx1MDQzMVx1MDQzNVx1MDQ0MFx1MDQzNSBcdTA0M0FcdTA0NDBcdTA0MzVcdTA0MzRcdTA0MzhcdTA0NDIgXHUwNDQzIFx1MDQzMVx1MDQzMFx1MDQzRFx1MDQzQVx1MDQ0MyBcdTA0M0RcdTA0MzAgJHtmbXRVc2QoYW1vdW50KX0gKFx1MDQzMVx1MDQzRVx1MDQ0MFx1MDQzMzogJHtmbXRVc2QoZ3AuZGVidCl9KS5gKTtcclxuICByZXR1cm4geyBvazogdHJ1ZSB9O1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gcmVwYXlMb2FuKFxyXG4gIHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsXHJcbiAgZ3A6IFN0b3JlZEdhbWVQbGF5ZXIsXHJcbiAgYW1vdW50OiBudW1iZXIsXHJcbik6IHsgb2s6IGJvb2xlYW47IGVycm9yPzogc3RyaW5nIH0ge1xyXG4gIGNvbnN0IHBheUFtb3VudCA9IE1hdGgubWluKGFtb3VudCwgZ3AuZGVidCk7XHJcbiAgaWYgKHBheUFtb3VudCA8PSAwKSB7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlx1MDQxMFx1MDQzQVx1MDQ0Mlx1MDQzOFx1MDQzMlx1MDQzRFx1MDQzRVx1MDQzM1x1MDQzRSBcdTA0MzFcdTA0M0VcdTA0NDBcdTA0MzNcdTA0NDMgXHUwNDNEXHUwNDM1XHUwNDNDXHUwNDMwXHUwNDU0XCIgfTtcclxuICB9XHJcbiAgaWYgKGdwLmNhc2ggPCBwYXlBbW91bnQpIHtcclxuICAgIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDFEXHUwNDM1XHUwNDM0XHUwNDNFXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDQyXHUwNDNEXHUwNDRDXHUwNDNFIFx1MDQzM1x1MDQzRVx1MDQ0Mlx1MDQ1Nlx1MDQzMlx1MDQzQVx1MDQzOCBcdTA0MzRcdTA0M0JcdTA0NEYgXHUwNDNGXHUwNDNFXHUwNDMzXHUwNDMwXHUwNDQ4XHUwNDM1XHUwNDNEXHUwNDNEXHUwNDRGXCIgfTtcclxuICB9XHJcbiAgaWYgKCFzcGVuZENhc2goZ3AsIHBheUFtb3VudCkpIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiXHUwNDFEXHUwNDM1XHUwNDM0XHUwNDNFXHUwNDQxXHUwNDQyXHUwNDMwXHUwNDQyXHUwNDNEXHUwNDRDXHUwNDNFIFx1MDQzM1x1MDQzRVx1MDQ0Mlx1MDQ1Nlx1MDQzMlx1MDQzQVx1MDQzOCBcdTA0MzRcdTA0M0JcdTA0NEYgXHUwNDNGXHUwNDNFXHUwNDMzXHUwNDMwXHUwNDQ4XHUwNDM1XHUwNDNEXHUwNDNEXHUwNDRGXCIgfTtcclxuICBncC5kZWJ0IC09IHBheUFtb3VudDtcclxuICBhZGRMb2coc3RhdGUsIFwibG9hblwiLCBgJHtncC51c2VybmFtZX0gXHUwNDNGXHUwNDNFXHUwNDMzXHUwNDMwXHUwNDQ4XHUwNDMwXHUwNDU0ICR7Zm10VXNkKHBheUFtb3VudCl9IFx1MDQzQVx1MDQ0MFx1MDQzNVx1MDQzNFx1MDQzOFx1MDQ0Mlx1MDQ0MyAoXHUwNDM3XHUwNDMwXHUwNDNCXHUwNDM4XHUwNDQ4XHUwNDNFXHUwNDNBOiAke2ZtdFVzZChncC5kZWJ0KX0pLmApO1xyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBwcm9wb3NlVHJhZGUoXHJcbiAgc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSxcclxuICBmcm9tUGxheWVyOiBTdG9yZWRHYW1lUGxheWVyLFxyXG4gIHRvUGxheWVyOiBTdG9yZWRHYW1lUGxheWVyLFxyXG4gIG9mZmVyQ2FzaDogbnVtYmVyLFxyXG4gIG9mZmVyVGlsZUluZGljZXM6IG51bWJlcltdLFxyXG4gIHJlcXVlc3RDYXNoOiBudW1iZXIsXHJcbiAgcmVxdWVzdFRpbGVJbmRpY2VzOiBudW1iZXJbXSxcclxuKTogeyBvazogYm9vbGVhbjsgZXJyb3I/OiBzdHJpbmcgfSB7XHJcbiAgaWYgKGZyb21QbGF5ZXIuaWQgPT09IHRvUGxheWVyLmlkKSByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIkNhbm5vdCB0cmFkZSB3aXRoIHlvdXJzZWxmXCIgfTtcclxuICBpZiAoZnJvbVBsYXllci5jYXNoIDwgb2ZmZXJDYXNoKSByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIk5vdCBlbm91Z2ggY2FzaCB0byBvZmZlclwiIH07XHJcblxyXG4gIGZvciAoY29uc3QgaWR4IG9mIG9mZmVyVGlsZUluZGljZXMpIHtcclxuICAgIGNvbnN0IHQgPSBzdGF0ZS5ib2FyZFtpZHhdO1xyXG4gICAgaWYgKCF0IHx8IHQub3duZXJQbGF5ZXJJZCAhPT0gZnJvbVBsYXllci5pZCkgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogYFlvdSBkbyBub3Qgb3duIHRpbGUgIyR7aWR4fWAgfTtcclxuICB9XHJcbiAgZm9yIChjb25zdCBpZHggb2YgcmVxdWVzdFRpbGVJbmRpY2VzKSB7XHJcbiAgICBjb25zdCB0ID0gc3RhdGUuYm9hcmRbaWR4XTtcclxuICAgIGlmICghdCB8fCB0Lm93bmVyUGxheWVySWQgIT09IHRvUGxheWVyLmlkKSByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBgVGFyZ2V0IGRvZXMgbm90IG93biB0aWxlICMke2lkeH1gIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCB0cmFkZTogU3RvcmVkVHJhZGVPZmZlciA9IHtcclxuICAgIGlkOiBzdGF0ZS5uZXh0VHJhZGVJZCsrLFxyXG4gICAgZnJvbUdhbWVQbGF5ZXJJZDogZnJvbVBsYXllci5pZCxcclxuICAgIGZyb21Vc2VybmFtZTogZnJvbVBsYXllci51c2VybmFtZSxcclxuICAgIHRvR2FtZVBsYXllcklkOiB0b1BsYXllci5pZCxcclxuICAgIHRvVXNlcm5hbWU6IHRvUGxheWVyLnVzZXJuYW1lLFxyXG4gICAgb2ZmZXJDYXNoLFxyXG4gICAgb2ZmZXJUaWxlSW5kaWNlcyxcclxuICAgIHJlcXVlc3RDYXNoLFxyXG4gICAgcmVxdWVzdFRpbGVJbmRpY2VzLFxyXG4gICAgc3RhdHVzOiBcInBlbmRpbmdcIixcclxuICB9O1xyXG4gIHN0YXRlLnBlbmRpbmdUcmFkZXMucHVzaCh0cmFkZSk7XHJcbiAgYWRkTG9nKHN0YXRlLCBcInRyYWRlXCIsIGAke2Zyb21QbGF5ZXIudXNlcm5hbWV9IFx1MDQzRlx1MDQ0MFx1MDQzRVx1MDQzRlx1MDQzRVx1MDQzRFx1MDQ0M1x1MDQ1NCBcdTA0NDNcdTA0MzNcdTA0M0VcdTA0MzRcdTA0NDMgXHUwNDMzXHUwNDQwXHUwNDMwXHUwNDMyXHUwNDQ2XHUwNDRFICR7dG9QbGF5ZXIudXNlcm5hbWV9LmApO1xyXG5cclxuICBpZiAodG9QbGF5ZXIuaXNCb3QpIHtcclxuICAgIGNvbnN0IG9mZmVyVmFsdWUgPVxyXG4gICAgICBvZmZlckNhc2ggKyBvZmZlclRpbGVJbmRpY2VzLnJlZHVjZSgocywgaSkgPT4gcyArIChzdGF0ZS5ib2FyZFtpXT8ucHJpY2UgPz8gMCksIDApO1xyXG4gICAgY29uc3QgcmVxdWVzdFZhbHVlID1cclxuICAgICAgcmVxdWVzdENhc2ggKyByZXF1ZXN0VGlsZUluZGljZXMucmVkdWNlKChzLCBpKSA9PiBzICsgKHN0YXRlLmJvYXJkW2ldPy5wcmljZSA/PyAwKSwgMCk7XHJcbiAgICAvLyBBIHN0cm9uZyBib3QgbmV2ZXIgaGFuZHMgb3ZlciBhIHRpbGUgdGhhdCB3b3VsZCBjb21wbGV0ZSBzb21lb25lJ3Mgc2V0LCBhbmQgd2FudHMgYSBwcmVtaXVtLlxyXG4gICAgY29uc3QgZ2l2ZXNBd2F5U2V0ID0gaXNTdHJvbmdCb3QodG9QbGF5ZXIpICYmIHJlcXVlc3RUaWxlSW5kaWNlcy5zb21lKChpKSA9PiB7XHJcbiAgICAgIGNvbnN0IHQgPSBzdGF0ZS5ib2FyZFtpXTtcclxuICAgICAgaWYgKCF0IHx8IHQudHlwZSAhPT0gXCJwcm9wZXJ0eVwiKSByZXR1cm4gZmFsc2U7XHJcbiAgICAgIHJldHVybiBzdGF0ZS5ib2FyZC5ldmVyeSgoZykgPT4gZy50eXBlICE9PSBcInByb3BlcnR5XCIgfHwgZy5jb2xvckdyb3VwICE9PSB0LmNvbG9yR3JvdXAgfHwgZy5pbmRleCA9PT0gaSB8fCBnLm93bmVyUGxheWVySWQgPT09IGZyb21QbGF5ZXIuaWQpO1xyXG4gICAgfSk7XHJcbiAgICBjb25zdCBwcmVtaXVtID0gaXNTdHJvbmdCb3QodG9QbGF5ZXIpID8gMS4zIDogMC45NTtcclxuICAgIGNvbnN0IGFjY2VwdCA9ICFnaXZlc0F3YXlTZXQgJiYgb2ZmZXJWYWx1ZSA+PSByZXF1ZXN0VmFsdWUgKiBwcmVtaXVtICYmIHRvUGxheWVyLmNhc2ggPj0gcmVxdWVzdENhc2g7XHJcbiAgICByZXNwb25kVHJhZGUoc3RhdGUsIHRyYWRlLmlkLCB0b1BsYXllci5pZCwgYWNjZXB0KTtcclxuICB9XHJcblxyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiByZXNwb25kVHJhZGUoXHJcbiAgc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSxcclxuICB0cmFkZUlkOiBudW1iZXIsXHJcbiAgcmVzcG9uZGVySWQ6IG51bWJlcixcclxuICBhY2NlcHQ6IGJvb2xlYW4sXHJcbik6IHsgb2s6IGJvb2xlYW47IGVycm9yPzogc3RyaW5nIH0ge1xyXG4gIGNvbnN0IHRyYWRlID0gc3RhdGUucGVuZGluZ1RyYWRlcy5maW5kKCh0KSA9PiB0LmlkID09PSB0cmFkZUlkICYmIHQuc3RhdHVzID09PSBcInBlbmRpbmdcIik7XHJcbiAgaWYgKCF0cmFkZSkgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJUcmFkZSBvZmZlciBub3QgZm91bmRcIiB9O1xyXG4gIGlmICh0cmFkZS50b0dhbWVQbGF5ZXJJZCAhPT0gcmVzcG9uZGVySWQpIHJldHVybiB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiTm90IGF1dGhvcml6ZWRcIiB9O1xyXG5cclxuICBpZiAoIWFjY2VwdCkge1xyXG4gICAgdHJhZGUuc3RhdHVzID0gXCJkZWNsaW5lZFwiO1xyXG4gICAgYWRkTG9nKHN0YXRlLCBcInRyYWRlXCIsIGAke3RyYWRlLnRvVXNlcm5hbWV9IFx1MDQzMlx1MDQ1Nlx1MDQzNFx1MDQ0NVx1MDQzOFx1MDQzQlx1MDQ0Rlx1MDQ1NCBcdTA0NDNcdTA0MzNcdTA0M0VcdTA0MzRcdTA0NDMgXHUwNDMyXHUwNDU2XHUwNDM0ICR7dHJhZGUuZnJvbVVzZXJuYW1lfS5gKTtcclxuICAgIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCBmcm9tUCA9IHN0YXRlLnBsYXllcnMuZmluZCgocCkgPT4gcC5pZCA9PT0gdHJhZGUuZnJvbUdhbWVQbGF5ZXJJZCk7XHJcbiAgY29uc3QgdG9QID0gc3RhdGUucGxheWVycy5maW5kKChwKSA9PiBwLmlkID09PSB0cmFkZS50b0dhbWVQbGF5ZXJJZCk7XHJcbiAgaWYgKCFmcm9tUCB8fCAhdG9QKSByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIlBsYXllciBtaXNzaW5nXCIgfTtcclxuICBpZiAoZnJvbVAuY2FzaCA8IHRyYWRlLm9mZmVyQ2FzaCB8fCB0b1AuY2FzaCA8IHRyYWRlLnJlcXVlc3RDYXNoKSB7XHJcbiAgICB0cmFkZS5zdGF0dXMgPSBcImRlY2xpbmVkXCI7XHJcbiAgICByZXR1cm4geyBvazogZmFsc2UsIGVycm9yOiBcIkluc3VmZmljaWVudCBjYXNoXCIgfTtcclxuICB9XHJcbiAgLy8gVGhlIG9mZmVyIG1heSBiZSBvbGQ6IGV2ZXJ5IHByb21pc2VkIHRpbGUgbXVzdCBzdGlsbCBiZWxvbmcgdG8gdGhlIHNpZGUgZ2l2aW5nIGl0LFxyXG4gIC8vIG90aGVyd2lzZSBvbmUgc2lkZSB3b3VsZCBwYXkgZm9yIHNvbWV0aGluZyBpdCBubyBsb25nZXIgZ2V0cy5cclxuICBjb25zdCBzdGlsbE93bmVkID1cclxuICAgICFmcm9tUC5pc0JhbmtydXB0ICYmXHJcbiAgICAhdG9QLmlzQmFua3J1cHQgJiZcclxuICAgIHRyYWRlLm9mZmVyVGlsZUluZGljZXMuZXZlcnkoKGlkeCkgPT4gc3RhdGUuYm9hcmRbaWR4XT8ub3duZXJQbGF5ZXJJZCA9PT0gZnJvbVAuaWQpICYmXHJcbiAgICB0cmFkZS5yZXF1ZXN0VGlsZUluZGljZXMuZXZlcnkoKGlkeCkgPT4gc3RhdGUuYm9hcmRbaWR4XT8ub3duZXJQbGF5ZXJJZCA9PT0gdG9QLmlkKTtcclxuICBpZiAoIXN0aWxsT3duZWQpIHtcclxuICAgIHRyYWRlLnN0YXR1cyA9IFwiZGVjbGluZWRcIjtcclxuICAgIGFkZExvZyhzdGF0ZSwgXCJ0cmFkZVwiLCBgXHUwNDIzXHUwNDMzXHUwNDNFXHUwNDM0XHUwNDQzIFx1MDQzQ1x1MDQ1Nlx1MDQzNiAke2Zyb21QLnVzZXJuYW1lfSBcdTA0NDJcdTA0MzAgJHt0b1AudXNlcm5hbWV9IFx1MDQ0MVx1MDQzQVx1MDQzMFx1MDQ0MVx1MDQzRVx1MDQzMlx1MDQzMFx1MDQzRFx1MDQzRTogXHUwNDMwXHUwNDNBXHUwNDQyXHUwNDM4XHUwNDMyXHUwNDM4IFx1MDQzMlx1MDQzNlx1MDQzNSBcdTA0MzdcdTA0M0NcdTA0NTZcdTA0M0RcdTA0MzhcdTA0M0JcdTA0MzggXHUwNDMyXHUwNDNCXHUwNDMwXHUwNDQxXHUwNDNEXHUwNDM4XHUwNDNBXHUwNDMwLmApO1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJUcmFkZSBpcyBvdXQgb2YgZGF0ZTogc29tZSBvZiBpdHMgYXNzZXRzIGNoYW5nZWQgb3duZXJcIiB9O1xyXG4gIH1cclxuXHJcbiAgaWYgKCFzcGVuZENhc2goZnJvbVAsIHRyYWRlLm9mZmVyQ2FzaCkgfHwgIXNwZW5kQ2FzaCh0b1AsIHRyYWRlLnJlcXVlc3RDYXNoKSkge1xyXG4gICAgdHJhZGUuc3RhdHVzID0gXCJkZWNsaW5lZFwiO1xyXG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJJbnN1ZmZpY2llbnQgY2FzaFwiIH07XHJcbiAgfVxyXG4gIGZyb21QLmNhc2ggKz0gdHJhZGUucmVxdWVzdENhc2g7XHJcbiAgdG9QLmNhc2ggKz0gdHJhZGUub2ZmZXJDYXNoO1xyXG5cclxuICBmb3IgKGNvbnN0IGlkeCBvZiB0cmFkZS5vZmZlclRpbGVJbmRpY2VzKSB7XHJcbiAgICBpZiAoc3RhdGUuYm9hcmRbaWR4XT8ub3duZXJQbGF5ZXJJZCA9PT0gZnJvbVAuaWQpIHtcclxuICAgICAgc3RhdGUuYm9hcmRbaWR4XS5vd25lclBsYXllcklkID0gdG9QLmlkO1xyXG4gICAgfVxyXG4gIH1cclxuICBmb3IgKGNvbnN0IGlkeCBvZiB0cmFkZS5yZXF1ZXN0VGlsZUluZGljZXMpIHtcclxuICAgIGlmIChzdGF0ZS5ib2FyZFtpZHhdPy5vd25lclBsYXllcklkID09PSB0b1AuaWQpIHtcclxuICAgICAgc3RhdGUuYm9hcmRbaWR4XS5vd25lclBsYXllcklkID0gZnJvbVAuaWQ7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICB0cmFkZS5zdGF0dXMgPSBcImFjY2VwdGVkXCI7XHJcbiAgYWRkTG9nKHN0YXRlLCBcInRyYWRlXCIsIGBcdTA0MjNcdTA0MzNcdTA0M0VcdTA0MzRcdTA0NDMgXHUwNDNDXHUwNDU2XHUwNDM2ICR7ZnJvbVAudXNlcm5hbWV9IFx1MDQ0Mlx1MDQzMCAke3RvUC51c2VybmFtZX0gXHUwNDQzXHUwNDNBXHUwNDNCXHUwNDMwXHUwNDM0XHUwNDM1XHUwNDNEXHUwNDNFIWApO1xyXG4gIHJldHVybiB7IG9rOiB0cnVlIH07XHJcbn1cclxuXHJcbmNvbnN0IGlzU3Ryb25nQm90ID0gKGdwOiBTdG9yZWRHYW1lUGxheWVyIHwgdW5kZWZpbmVkKSA9PiAhIWdwICYmIGdwLmlzQm90ICYmIGdwLmJvdExldmVsID09PSBcInN0cm9uZ1wiO1xyXG5cclxuLyoqXHJcbiAqIFdoYXQgYSB0aWxlIGlzIHdvcnRoIHRvIGEgc3Ryb25nIGJvdDogaXRzIHByaWNlLCBtb3JlIGlmIGl0IGNvbXBsZXRlcyBvciBleHRlbmRzXHJcbiAqIHRoZSBib3QncyBjb2xvdXIgc2V0LCBhbmQgbW9yZSBhZ2FpbiBpZiBpdCBzdG9wcyBhbiBvcHBvbmVudCBmcm9tIGNvbXBsZXRpbmcgb25lLlxyXG4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIHN0cm9uZ0JvdFRpbGVWYWx1ZShzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBib3Q6IFN0b3JlZEdhbWVQbGF5ZXIsIHRpbGU6IFN0b3JlZEJvYXJkVGlsZSk6IG51bWJlciB7XHJcbiAgbGV0IHZhbHVlID0gdGlsZS5wcmljZTtcclxuICBpZiAodGlsZS50eXBlICE9PSBcInByb3BlcnR5XCIpIHJldHVybiBNYXRoLnJvdW5kKHZhbHVlICogMS4xKTtcclxuICBjb25zdCBncm91cCA9IHN0YXRlLmJvYXJkLmZpbHRlcigodCkgPT4gdC50eXBlID09PSBcInByb3BlcnR5XCIgJiYgdC5jb2xvckdyb3VwID09PSB0aWxlLmNvbG9yR3JvdXAgJiYgdC5pbmRleCAhPT0gdGlsZS5pbmRleCk7XHJcbiAgY29uc3QgbWluZSA9IGdyb3VwLmZpbHRlcigodCkgPT4gdC5vd25lclBsYXllcklkID09PSBib3QuaWQpLmxlbmd0aDtcclxuICBpZiAoZ3JvdXAubGVuZ3RoID4gMCAmJiBtaW5lID09PSBncm91cC5sZW5ndGgpIHZhbHVlICo9IDEuODtcclxuICBlbHNlIGlmIChtaW5lID4gMCkgdmFsdWUgKj0gMS4zO1xyXG4gIGNvbnN0IG93bmVycyA9IG5ldyBTZXQoZ3JvdXAubWFwKCh0KSA9PiB0Lm93bmVyUGxheWVySWQpKTtcclxuICBpZiAoZ3JvdXAubGVuZ3RoID4gMCAmJiBvd25lcnMuc2l6ZSA9PT0gMSAmJiAhb3duZXJzLmhhcyhudWxsKSAmJiAhb3duZXJzLmhhcyhib3QuaWQpKSB2YWx1ZSAqPSAxLjU7XHJcbiAgcmV0dXJuIE1hdGgucm91bmQodmFsdWUpO1xyXG59XHJcblxyXG4vKiogT2ZmZXJzIHRvIGJ1eSB0aGUgb25lIHRpbGUgdGhhdCBzdGFuZHMgYmV0d2VlbiBhIHN0cm9uZyBib3QgYW5kIGEgZnVsbCBjb2xvdXIgc2V0LiBBc2tzIGVhY2ggb3duZXIgb25jZSBwZXIgdGlsZS4gKi9cclxuZnVuY3Rpb24gc3Ryb25nQm90U2Vla1NldChzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBib3Q6IFN0b3JlZEdhbWVQbGF5ZXIpOiB2b2lkIHtcclxuICBmb3IgKGNvbnN0IHRpbGUgb2Ygc3RhdGUuYm9hcmQpIHtcclxuICAgIGlmICh0aWxlLnR5cGUgIT09IFwicHJvcGVydHlcIiB8fCB0aWxlLm93bmVyUGxheWVySWQgPT09IG51bGwgfHwgdGlsZS5vd25lclBsYXllcklkID09PSBib3QuaWQgfHwgdGlsZS5ob3VzZXMgPiAwKSBjb250aW51ZTtcclxuICAgIGNvbnN0IGdyb3VwID0gc3RhdGUuYm9hcmQuZmlsdGVyKCh0KSA9PiB0LnR5cGUgPT09IFwicHJvcGVydHlcIiAmJiB0LmNvbG9yR3JvdXAgPT09IHRpbGUuY29sb3JHcm91cCk7XHJcbiAgICBpZiAoZ3JvdXAubGVuZ3RoIDwgMiB8fCAhZ3JvdXAuZXZlcnkoKHQpID0+IHQuaW5kZXggPT09IHRpbGUuaW5kZXggfHwgdC5vd25lclBsYXllcklkID09PSBib3QuaWQpKSBjb250aW51ZTtcclxuICAgIGNvbnN0IG93bmVyID0gc3RhdGUucGxheWVycy5maW5kKChwKSA9PiBwLmlkID09PSB0aWxlLm93bmVyUGxheWVySWQpO1xyXG4gICAgaWYgKCFvd25lciB8fCBvd25lci5pc0JhbmtydXB0KSBjb250aW51ZTtcclxuICAgIGNvbnN0IGFza2VkQmVmb3JlID0gc3RhdGUucGVuZGluZ1RyYWRlcy5zb21lKFxyXG4gICAgICAodHIpID0+IHRyLmZyb21HYW1lUGxheWVySWQgPT09IGJvdC5pZCAmJiB0ci50b0dhbWVQbGF5ZXJJZCA9PT0gb3duZXIuaWQgJiYgdHIucmVxdWVzdFRpbGVJbmRpY2VzLmluY2x1ZGVzKHRpbGUuaW5kZXgpLFxyXG4gICAgKTtcclxuICAgIGlmIChhc2tlZEJlZm9yZSkgY29udGludWU7XHJcbiAgICBjb25zdCBvZmZlciA9IE1hdGgucm91bmQoKHRpbGUucHJpY2UgKiAxLjcpIC8gMTAwMDApICogMTAwMDA7XHJcbiAgICBpZiAoYm90LmNhc2ggPCBvZmZlciArIDIwMDAwMCkgY29udGludWU7XHJcbiAgICBwcm9wb3NlVHJhZGUoc3RhdGUsIGJvdCwgb3duZXIsIG9mZmVyLCBbXSwgMCwgW3RpbGUuaW5kZXhdKTtcclxuICAgIHJldHVybjtcclxuICB9XHJcbn1cclxuXHJcbi8qKiBNb3J0Z2FnZXMgdGlsZXMgb3V0c2lkZSBhbnkgY29tcGxldGUgc2V0IHRvIHBheSBmb3IgaG91c2VzIG9uIGEgc2V0IHRoYXQgaXMgc3RpbGwgdGhpbi4gKi9cclxuZnVuY3Rpb24gc3Ryb25nQm90RnVuZEJ1aWxkaW5nKHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsIGJvdDogU3RvcmVkR2FtZVBsYXllcik6IHZvaWQge1xyXG4gIGNvbnN0IHRoaW5TZXQgPSBzdGF0ZS5ib2FyZC5maW5kKFxyXG4gICAgKHQpID0+IHQudHlwZSA9PT0gXCJwcm9wZXJ0eVwiICYmIHQub3duZXJQbGF5ZXJJZCA9PT0gYm90LmlkICYmICF0LmlzTW9ydGdhZ2VkICYmIHQuaG91c2VzIDwgMyAmJlxyXG4gICAgICBvd25zRnVsbENvbG9yR3JvdXAoc3RhdGUuYm9hcmQsIGJvdC5pZCwgdC5jb2xvckdyb3VwKSxcclxuICApO1xyXG4gIGlmICghdGhpblNldCkgcmV0dXJuO1xyXG4gIGNvbnN0IHRhcmdldCA9IHRoaW5TZXQuaG91c2VDb3N0ICogMiArIDI1MDAwMDtcclxuICBjb25zdCBzcGFyZSA9IHN0YXRlLmJvYXJkLmZpbHRlcihcclxuICAgICh0KSA9PiB0Lm93bmVyUGxheWVySWQgPT09IGJvdC5pZCAmJiAhdC5pc01vcnRnYWdlZCAmJiB0LmhvdXNlcyA9PT0gMCAmJlxyXG4gICAgICAhKHQudHlwZSA9PT0gXCJwcm9wZXJ0eVwiICYmIG93bnNGdWxsQ29sb3JHcm91cChzdGF0ZS5ib2FyZCwgYm90LmlkLCB0LmNvbG9yR3JvdXApKSxcclxuICApLnNvcnQoKGEsIGIpID0+IGEucHJpY2UgLSBiLnByaWNlKTtcclxuICBmb3IgKGNvbnN0IHQgb2Ygc3BhcmUpIHtcclxuICAgIGlmIChib3QuY2FzaCA+PSB0YXJnZXQpIGJyZWFrO1xyXG4gICAgdG9nZ2xlTW9ydGdhZ2VUaWxlKHN0YXRlLCBib3QsIHQuaW5kZXgpO1xyXG4gIH1cclxufVxyXG5cclxuZnVuY3Rpb24gZXhlY3V0ZVNpbmdsZUJvdFR1cm4oc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSwgYm90OiBTdG9yZWRHYW1lUGxheWVyLCBjcmVkaXRMaW1pdDogbnVtYmVyKTogdm9pZCB7XHJcbiAgaWYgKG11c3RQYXlKYWlsUmVsZWFzZShib3QpKSB7XHJcbiAgICBjb25zdCBzaG9ydGZhbGwgPSBKQUlMX1JFTEVBU0VfRkVFIC0gYm90LmNhc2g7XHJcbiAgICBpZiAoc2hvcnRmYWxsID4gMCAmJiBib3QuZGVidCArIHNob3J0ZmFsbCA8PSBjcmVkaXRMaW1pdCkgdGFrZUxvYW4oc3RhdGUsIGJvdCwgc2hvcnRmYWxsLCBjcmVkaXRMaW1pdCk7XHJcbiAgICBpZiAoIXBheUphaWxSZWxlYXNlKHN0YXRlLCBib3QpLm9rKSB7XHJcbiAgICAgIGRlY2xhcmVQbGF5ZXJCYW5rcnVwdGN5KHN0YXRlLCBib3QpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgfVxyXG4gIHJvbGxEaWNlRm9yUGxheWVyKHN0YXRlLCBib3QpO1xyXG4gIGlmIChzdGF0ZS53aW5uZXJHYW1lUGxheWVySWQgIT09IG51bGwpIHJldHVybjtcclxuXHJcbiAgaWYgKHN0YXRlLnR1cm5QaGFzZSA9PT0gXCJhY3Rpb25cIikge1xyXG4gICAgY29uc3QgdGlsZSA9IHN0YXRlLmJvYXJkW2JvdC5wb3NpdGlvbl07XHJcbiAgICBpZiAodGlsZT8udHlwZSA9PT0gXCJjYXNpbm9cIikge1xyXG4gICAgICBpZiAoaXNTdHJvbmdCb3QoYm90KSAmJiBib3QuY2FzaCA+IDApIHtcclxuICAgICAgICAvLyBUaGUgY2FzaW5vIGhhcyBubyBlZGdlIHRvIGV4cGxvaXQ6IGEgc3Ryb25nIGJvdCBrZWVwcyB0aGUgc3Rha2Ugc3ltYm9saWMuXHJcbiAgICAgICAgcGxhY2VDYXNpbm9CZXQoc3RhdGUsIGJvdCwgXCJyZWRcIiwgTWF0aC5taW4oMTAwMCwgYm90LmNhc2gpKTtcclxuICAgICAgfSBlbHNlIGlmIChib3QuY2FzaCA+IDApIHtcclxuICAgICAgICBjb25zdCBjb2xvcnM6IENhc2lub0NvbG9yW10gPSBbXCJyZWRcIiwgXCJibGFja1wiLCBcImdyZWVuXCJdO1xyXG4gICAgICAgIHBsYWNlQ2FzaW5vQmV0KHN0YXRlLCBib3QsIGNvbG9yc1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBjb2xvcnMubGVuZ3RoKV0sIE1hdGgubWluKDEwMDAwMCwgYm90LmNhc2gpKTtcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICBzdGF0ZS50dXJuUGhhc2UgPSBcImVuZF90dXJuXCI7XHJcbiAgICAgIH1cclxuICAgIH0gZWxzZSBpZiAoZ2V0UGVuZGluZ0xhbmRpbmdDaGFyZ2Uoc3RhdGUsIGJvdCkpIHtcclxuICAgICAgY29uc3QgY2hhcmdlID0gZ2V0UGVuZGluZ0xhbmRpbmdDaGFyZ2Uoc3RhdGUsIGJvdCkhO1xyXG4gICAgICBsZXQgc2hvcnRmYWxsID0gTWF0aC5tYXgoMCwgY2hhcmdlLmFtb3VudCAtIGJvdC5jYXNoKTtcclxuICAgICAgY29uc3QgYXZhaWxhYmxlQ3JlZGl0ID0gTWF0aC5tYXgoMCwgY3JlZGl0TGltaXQgLSBib3QuZGVidCk7XHJcbiAgICAgIGlmIChzaG9ydGZhbGwgPiAwICYmIGF2YWlsYWJsZUNyZWRpdCA+IDApIHtcclxuICAgICAgICBjb25zdCBib3Jyb3dlZCA9IE1hdGgubWluKHNob3J0ZmFsbCwgYXZhaWxhYmxlQ3JlZGl0KTtcclxuICAgICAgICB0YWtlTG9hbihzdGF0ZSwgYm90LCBib3Jyb3dlZCwgY3JlZGl0TGltaXQpO1xyXG4gICAgICAgIHNob3J0ZmFsbCA9IE1hdGgubWF4KDAsIGNoYXJnZS5hbW91bnQgLSBib3QuY2FzaCk7XHJcbiAgICAgIH1cclxuICAgICAgaWYgKHNob3J0ZmFsbCA+IDApIHtcclxuICAgICAgICBjb25zdCBtb3J0Z2FnZWFibGUgPSBzdGF0ZS5ib2FyZC5maWx0ZXIoXHJcbiAgICAgICAgICAoY2FuZGlkYXRlKSA9PiBjYW5kaWRhdGUub3duZXJQbGF5ZXJJZCA9PT0gYm90LmlkICYmICFjYW5kaWRhdGUuaXNNb3J0Z2FnZWQgJiYgY2FuZGlkYXRlLmhvdXNlcyA9PT0gMCxcclxuICAgICAgICApO1xyXG4gICAgICAgIGZvciAoY29uc3QgYXNzZXQgb2YgbW9ydGdhZ2VhYmxlKSB7XHJcbiAgICAgICAgICBpZiAoYm90LmNhc2ggPj0gY2hhcmdlLmFtb3VudCkgYnJlYWs7XHJcbiAgICAgICAgICB0b2dnbGVNb3J0Z2FnZVRpbGUoc3RhdGUsIGJvdCwgYXNzZXQuaW5kZXgpO1xyXG4gICAgICAgIH1cclxuICAgICAgfVxyXG4gICAgICBpZiAoYm90LmNhc2ggPj0gY2hhcmdlLmFtb3VudCkge1xyXG4gICAgICAgIHBheUxhbmRpbmdDaGFyZ2Uoc3RhdGUsIGJvdCk7XHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgZGVjbGFyZVBsYXllckJhbmtydXB0Y3koc3RhdGUsIGJvdCk7XHJcbiAgICAgIH1cclxuICAgIH0gZWxzZSBpZiAodGlsZSAmJiB0aWxlLm93bmVyUGxheWVySWQgPT09IG51bGwgJiYgdGlsZS5wcmljZSA+IDAgJiYgaXNTdHJvbmdCb3QoYm90KSkge1xyXG4gICAgICAvLyBTdHJvbmcgYm90cyBidXkgYWxtb3N0IGV2ZXJ5dGhpbmcgZWFybHkgYW5kIGJvcnJvdyBmb3IgdGlsZXMgdGhhdCBtYXR0ZXIgdG8gYSBzZXQuXHJcbiAgICAgIGNvbnN0IHJlc2VydmUgPSA2MDAwMDtcclxuICAgICAgY29uc3Qgd2FudGVkID0gc3Ryb25nQm90VGlsZVZhbHVlKHN0YXRlLCBib3QsIHRpbGUpID4gdGlsZS5wcmljZSAqIDEuMDU7XHJcbiAgICAgIGlmIChib3QuY2FzaCA8IHRpbGUucHJpY2UgKyByZXNlcnZlICYmIHdhbnRlZCkge1xyXG4gICAgICAgIGNvbnN0IG5lZWQgPSB0aWxlLnByaWNlICsgcmVzZXJ2ZSAtIGJvdC5jYXNoO1xyXG4gICAgICAgIGlmIChib3QuZGVidCArIG5lZWQgPD0gY3JlZGl0TGltaXQpIHRha2VMb2FuKHN0YXRlLCBib3QsIG5lZWQsIGNyZWRpdExpbWl0KTtcclxuICAgICAgfVxyXG4gICAgICBpZiAoYm90LmNhc2ggPj0gdGlsZS5wcmljZSArICh3YW50ZWQgPyAwIDogcmVzZXJ2ZSkpIGJ1eUN1cnJlbnRUaWxlKHN0YXRlLCBib3QpO1xyXG4gICAgICBlbHNlIHN0YXRlLnR1cm5QaGFzZSA9IFwiZW5kX3R1cm5cIjtcclxuICAgIH0gZWxzZSBpZiAodGlsZSAmJiB0aWxlLm93bmVyUGxheWVySWQgPT09IG51bGwgJiYgdGlsZS5wcmljZSA+IDApIHtcclxuICAgICAgaWYgKGJvdC5jYXNoID49IHRpbGUucHJpY2UgKyAxNTAwMDApIHtcclxuICAgICAgICBidXlDdXJyZW50VGlsZShzdGF0ZSwgYm90KTtcclxuICAgICAgfSBlbHNlIGlmIChib3QuY2FzaCA8IHRpbGUucHJpY2UgJiYgYm90LmRlYnQgKyAzMDAwMDAgPD0gY3JlZGl0TGltaXQgJiYgdGlsZS5wcmljZSA+PSAxODAwMDApIHtcclxuICAgICAgICB0YWtlTG9hbihzdGF0ZSwgYm90LCAzMDAwMDAsIGNyZWRpdExpbWl0KTtcclxuICAgICAgICBpZiAoYm90LmNhc2ggPj0gdGlsZS5wcmljZSkge1xyXG4gICAgICAgICAgYnV5Q3VycmVudFRpbGUoc3RhdGUsIGJvdCk7XHJcbiAgICAgICAgfSBlbHNlIHtcclxuICAgICAgICAgIHN0YXRlLnR1cm5QaGFzZSA9IFwiZW5kX3R1cm5cIjtcclxuICAgICAgICB9XHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgc3RhdGUudHVyblBoYXNlID0gXCJlbmRfdHVyblwiO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBpZiAoaXNTdHJvbmdCb3QoYm90KSkge1xyXG4gICAgc3Ryb25nQm90U2Vla1NldChzdGF0ZSwgYm90KTtcclxuICAgIHN0cm9uZ0JvdEZ1bmRCdWlsZGluZyhzdGF0ZSwgYm90KTtcclxuICAgIC8vIEJ1aWxkIHVwIGV2ZXJ5IGNvbXBsZXRlIHNldCBldmVubHksIGtlZXBpbmcgYSBjdXNoaW9uIGZvciByZW50LlxyXG4gICAgZm9yIChsZXQgYnVpbHQgPSAwOyBidWlsdCA8IDY7IGJ1aWx0KyspIHtcclxuICAgICAgY29uc3Qgb3B0aW9ucyA9IHN0YXRlLmJvYXJkLmZpbHRlcihcclxuICAgICAgICAodCkgPT5cclxuICAgICAgICAgIHQudHlwZSA9PT0gXCJwcm9wZXJ0eVwiICYmXHJcbiAgICAgICAgICB0Lm93bmVyUGxheWVySWQgPT09IGJvdC5pZCAmJlxyXG4gICAgICAgICAgIXQuaXNNb3J0Z2FnZWQgJiZcclxuICAgICAgICAgIHQuaG91c2VzIDwgNSAmJlxyXG4gICAgICAgICAgb3duc0Z1bGxDb2xvckdyb3VwKHN0YXRlLmJvYXJkLCBib3QuaWQsIHQuY29sb3JHcm91cCkgJiZcclxuICAgICAgICAgIGNhbkJ1aWxkT25Mb3dlc3RHcm91cExldmVsKHN0YXRlLmJvYXJkLCB0KSAmJlxyXG4gICAgICAgICAgYm90LmNhc2ggPj0gdC5ob3VzZUNvc3QgKyAyNTAwMDAsXHJcbiAgICAgICk7XHJcbiAgICAgIGlmICghb3B0aW9ucy5sZW5ndGgpIGJyZWFrO1xyXG4gICAgICBvcHRpb25zLnNvcnQoKGEsIGIpID0+IGEuaG91c2VzIC0gYi5ob3VzZXMgfHwgYi5iYXNlUmVudCAtIGEuYmFzZVJlbnQpO1xyXG4gICAgICBpZiAoIWJ1aWxkSG91c2VPblRpbGUoc3RhdGUsIGJvdCwgb3B0aW9uc1swXS5pbmRleCkub2spIGJyZWFrO1xyXG4gICAgfVxyXG4gICAgaWYgKGJvdC5kZWJ0ID4gMCAmJiBib3QuY2FzaCA+IDEyMDAwMDApIHJlcGF5TG9hbihzdGF0ZSwgYm90LCBNYXRoLm1pbihib3QuZGVidCwgYm90LmNhc2ggLSA5MDAwMDApKTtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIGlmIChib3QuY2FzaCA+IDYwMDAwMCkge1xyXG4gICAgY29uc3QgYnVpbGRhYmxlID0gc3RhdGUuYm9hcmQuZmluZChcclxuICAgICAgKHQpID0+XHJcbiAgICAgICAgdC50eXBlID09PSBcInByb3BlcnR5XCIgJiZcclxuICAgICAgICB0Lm93bmVyUGxheWVySWQgPT09IGJvdC5pZCAmJlxyXG4gICAgICAgICF0LmlzTW9ydGdhZ2VkICYmXHJcbiAgICAgICAgdC5ob3VzZXMgPCA1ICYmXHJcbiAgICAgICAgb3duc0Z1bGxDb2xvckdyb3VwKHN0YXRlLmJvYXJkLCBib3QuaWQsIHQuY29sb3JHcm91cCkgJiZcclxuICAgICAgICBjYW5CdWlsZE9uTG93ZXN0R3JvdXBMZXZlbChzdGF0ZS5ib2FyZCwgdCkgJiZcclxuICAgICAgICBib3QuY2FzaCA+PSB0LmhvdXNlQ29zdCArIDMwMDAwMCxcclxuICAgICk7XHJcbiAgICBpZiAoYnVpbGRhYmxlKSB7XHJcbiAgICAgIGJ1aWxkSG91c2VPblRpbGUoc3RhdGUsIGJvdCwgYnVpbGRhYmxlLmluZGV4KTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIGlmIChib3QuZGVidCA+IDAgJiYgYm90LmNhc2ggPiA5MDAwMDApIHtcclxuICAgIHJlcGF5TG9hbihzdGF0ZSwgYm90LCBNYXRoLm1pbihib3QuZGVidCwgMjAwMDAwKSk7XHJcbiAgfVxyXG59XHJcblxyXG4vKipcclxuICogUGFzc2VzIHRoZSB0dXJuIHRvIHRoZSBuZXh0IHBsYXllciB3aG8gY2FuIG1vdmUuIEJvdHMgYXJlIG5vdCBwbGF5ZWQgaGVyZTpcclxuICogYSBib3QncyB0dXJuIGlzIGxlZnQgcGVuZGluZyAocGhhc2UgXCJyb2xsXCIpIGFuZCB0aGUgc2VydmVyIHBsYXlzIGl0IHdpdGhcclxuICogcnVuUGVuZGluZ0JvdFR1cm4oKSBhZnRlciBCT1RfVFVSTl9ERUxBWV9NUywgc28gZWFjaCBtb3ZlIGlzIHNhdmVkIGFuZCBzaG93blxyXG4gKiBvbiBpdHMgb3duIGluc3RlYWQgb2YgZXZlcnkgYm90IG1vdmluZyBhdCBvbmNlLlxyXG4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIGFkdmFuY2VUdXJuKHN0YXRlOiBTdG9yZWRSb29tU3RhdGUpOiB2b2lkIHtcclxuICBpZiAoc3RhdGUudHVyblBoYXNlID09PSBcImZpbmlzaGVkXCIpIHJldHVybjtcclxuXHJcbiAgY29uc3QgYWN0aXZlUGxheWVycyA9IHN0YXRlLnBsYXllcnMuZmlsdGVyKChwKSA9PiAhcC5pc0JhbmtydXB0KTtcclxuICBpZiAoYWN0aXZlUGxheWVycy5sZW5ndGggPD0gMSkge1xyXG4gICAgc3RhdGUudHVyblBoYXNlID0gXCJmaW5pc2hlZFwiO1xyXG4gICAgc3RhdGUud2lubmVyR2FtZVBsYXllcklkID0gYWN0aXZlUGxheWVyc1swXT8uaWQgPz8gbnVsbDtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIGxldCBzYWZldHkgPSAwO1xyXG4gIHdoaWxlIChzYWZldHkgPCBzdGF0ZS5wbGF5ZXJzLmxlbmd0aCArIDEpIHtcclxuICAgIHNhZmV0eSsrO1xyXG4gICAgY29uc3QgY3VycmVudElkeCA9IHN0YXRlLnBsYXllcnMuZmluZEluZGV4KChwKSA9PiBwLmlkID09PSBzdGF0ZS5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCk7XHJcbiAgICBsZXQgbmV4dElkeCA9IChjdXJyZW50SWR4ICsgMSkgJSBzdGF0ZS5wbGF5ZXJzLmxlbmd0aDtcclxuICAgIHdoaWxlIChzdGF0ZS5wbGF5ZXJzW25leHRJZHhdLmlzQmFua3J1cHQpIHtcclxuICAgICAgbmV4dElkeCA9IChuZXh0SWR4ICsgMSkgJSBzdGF0ZS5wbGF5ZXJzLmxlbmd0aDtcclxuICAgIH1cclxuXHJcbiAgICAvLyBCYWNrIGF0IHRoZSBmaXJzdCBzZWF0OiBhIG5ldyByb3VuZCBzdGFydHMuIEEgbW9kZSB3aXRoIGEgcm91bmQgbGltaXQgZW5kcyBoZXJlLlxyXG4gICAgaWYgKG5leHRJZHggPD0gY3VycmVudElkeCAmJiBzdGF0ZS5yb3VuZE51bWJlciAhPT0gdW5kZWZpbmVkKSB7XHJcbiAgICAgIHN0YXRlLnJvdW5kTnVtYmVyICs9IDE7XHJcbiAgICAgIGNvbnN0IGxpbWl0ID0gc3RhdGUucnVsZXM/LnJvdW5kTGltaXQ7XHJcbiAgICAgIGlmIChsaW1pdCAmJiBzdGF0ZS5yb3VuZE51bWJlciA+IGxpbWl0KSB7XHJcbiAgICAgICAgZmluaXNoT25Sb3VuZExpbWl0KHN0YXRlLCBsaW1pdCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3QgbmV4dFBsYXllciA9IHN0YXRlLnBsYXllcnNbbmV4dElkeF07XHJcbiAgICBzdGF0ZS5jdXJyZW50VHVybkdhbWVQbGF5ZXJJZCA9IG5leHRQbGF5ZXIuaWQ7XHJcbiAgICBzdGF0ZS50dXJuTnVtYmVyICs9IDE7XHJcbiAgICBzdGF0ZS5yb2xsc1RoaXNUdXJuID0gMDtcclxuICAgIHN0YXRlLnR1cm5TdGFydGVkQXQgPSBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCk7XHJcblxyXG4gICAgaWYgKG5leHRQbGF5ZXIuc2tpcE5leHRUdXJuKSB7XHJcbiAgICAgIG5leHRQbGF5ZXIuc2tpcE5leHRUdXJuID0gZmFsc2U7XHJcbiAgICAgIGFkZExvZyhzdGF0ZSwgXCJldmVudFwiLCBgJHtuZXh0UGxheWVyLnVzZXJuYW1lfSBcdTA0M0ZcdTA0NDBcdTA0M0VcdTA0M0ZcdTA0NDNcdTA0NDFcdTA0M0FcdTA0MzBcdTA0NTQgXHUwNDQ1XHUwNDU2XHUwNDM0IFx1MDQ0N1x1MDQzNVx1MDQ0MFx1MDQzNVx1MDQzNyBcdTA0M0FcdTA0M0JcdTA0NTZcdTA0NDJcdTA0MzhcdTA0M0RcdTA0M0FcdTA0NDMgXHUwMEFCXHUwNDFGXHUwNDQwXHUwNDNFXHUwNDNGXHUwNDQzXHUwNDQxXHUwNDNBXHUwMEJCLmApO1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBpZiAobmV4dFBsYXllci5tb3ZlQmFja3dhcmROZXh0VHVybikge1xyXG4gICAgICBuZXh0UGxheWVyLm1vdmVCYWNrd2FyZE5leHRUdXJuID0gZmFsc2U7XHJcbiAgICAgIG5leHRQbGF5ZXIubW92ZUJhY2t3YXJkT25OZXh0TW92ZSA9IHRydWU7XHJcbiAgICB9XHJcblxyXG4gICAgc3RhdGUudHVyblBoYXNlID0gXCJyb2xsXCI7XHJcbiAgICBicmVhaztcclxuICB9XHJcbiAgc3RhdGUudHVyblN0YXJ0ZWRBdCA9IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKTtcclxufVxyXG5cclxuLyoqIFRoZSBsYXN0IHJvdW5kIGlzIG92ZXI6IHRoZSBwbGF5ZXIgd2l0aCB0aGUgbGFyZ2VzdCBuZXQgd29ydGggd2lucy4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIGZpbmlzaE9uUm91bmRMaW1pdChzdGF0ZTogU3RvcmVkUm9vbVN0YXRlLCBsaW1pdDogbnVtYmVyKTogdm9pZCB7XHJcbiAgY29uc3QgYWxpdmUgPSBzdGF0ZS5wbGF5ZXJzLmZpbHRlcigocCkgPT4gIXAuaXNCYW5rcnVwdCk7XHJcbiAgaWYgKGFsaXZlLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xyXG4gIGNvbnN0IGJlc3QgPSBhbGl2ZS5yZWR1Y2UoKGEsIGIpID0+IChjYWxjdWxhdGVOZXRXb3J0aChzdGF0ZSwgYikgPiBjYWxjdWxhdGVOZXRXb3J0aChzdGF0ZSwgYSkgPyBiIDogYSkpO1xyXG4gIHN0YXRlLnJvdW5kTnVtYmVyID0gbGltaXQ7XHJcbiAgc3RhdGUud2lubmVyR2FtZVBsYXllcklkID0gYmVzdC5pZDtcclxuICBzdGF0ZS50dXJuUGhhc2UgPSBcImZpbmlzaGVkXCI7XHJcbiAgc3RhdGUuYWN0aXZlQXVjdGlvbiA9IG51bGw7XHJcbiAgZGVsZXRlIHN0YXRlLnBlbmRpbmdFdmVudENhcmRDaG9pY2U7XHJcbiAgYWRkTG9nKHN0YXRlLCBcInN5c3RlbVwiLCBgXHUwNDFDXHUwNDM4XHUwNDNEXHUwNDQzXHUwNDNCXHUwNDNFICR7bGltaXR9IFx1MDQzQVx1MDQ1Nlx1MDQzQiBcdTIwMTQgXHUwNDNGXHUwNDMwXHUwNDQwXHUwNDQyXHUwNDU2XHUwNDRFIFx1MDQzN1x1MDQzMFx1MDQzMlx1MDQzNVx1MDQ0MFx1MDQ0OFx1MDQzNVx1MDQzRFx1MDQzRS4gXHUwNDFGXHUwNDM1XHUwNDQwXHUwNDM1XHUwNDNDXHUwNDMwXHUwNDMzXHUwNDMwXHUwNDU0ICR7YmVzdC51c2VybmFtZX0gXHUwNDM3IFx1MDQzRFx1MDQzMFx1MDQzOVx1MDQzMVx1MDQ1Nlx1MDQzQlx1MDQ0Q1x1MDQ0OFx1MDQzOFx1MDQzQyBcdTA0M0FcdTA0MzBcdTA0M0ZcdTA0NTZcdTA0NDJcdTA0MzBcdTA0M0JcdTA0M0VcdTA0M0MuYCk7XHJcbn1cclxuXHJcbi8qKiBUaW1lIGEgYm90IHdhaXRzIGJlZm9yZSBtb3Zpbmc6IGxvbmcgZW5vdWdoIGZvciB0aGUgcHJldmlvdXMgdG9rZW4ncyB3YWxrIHRvIGZpbmlzaCBvbiBzY3JlZW4uICovXHJcbmV4cG9ydCBjb25zdCBCT1RfVFVSTl9ERUxBWV9NUyA9IDMyMDA7XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gaXNCb3RUdXJuUGVuZGluZyhzdGF0ZTogU3RvcmVkUm9vbVN0YXRlKTogYm9vbGVhbiB7XHJcbiAgaWYgKHN0YXRlLnR1cm5QaGFzZSAhPT0gXCJyb2xsXCIgfHwgc3RhdGUud2lubmVyR2FtZVBsYXllcklkICE9PSBudWxsKSByZXR1cm4gZmFsc2U7XHJcbiAgY29uc3QgY3VycmVudCA9IHN0YXRlLnBsYXllcnMuZmluZCgocCkgPT4gcC5pZCA9PT0gc3RhdGUuY3VycmVudFR1cm5HYW1lUGxheWVySWQpO1xyXG4gIHJldHVybiAhIWN1cnJlbnQgJiYgY3VycmVudC5pc0JvdCAmJiAhY3VycmVudC5pc0JhbmtydXB0O1xyXG59XHJcblxyXG4vKiogRXBvY2ggbXMgYXQgd2hpY2ggdGhlIHBlbmRpbmcgYm90IHR1cm4gaXMgZHVlLCBvciBudWxsIHdoZW4gbm8gYm90IGlzIHdhaXRpbmcuICovXHJcbmV4cG9ydCBmdW5jdGlvbiBib3RUdXJuRHVlQXQoc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSk6IG51bWJlciB8IG51bGwge1xyXG4gIGlmICghaXNCb3RUdXJuUGVuZGluZyhzdGF0ZSkpIHJldHVybiBudWxsO1xyXG4gIGNvbnN0IHN0YXJ0ZWQgPSBEYXRlLnBhcnNlKHN0YXRlLnR1cm5TdGFydGVkQXQgPz8gXCJcIik7XHJcbiAgcmV0dXJuIChOdW1iZXIuaXNGaW5pdGUoc3RhcnRlZCkgPyBzdGFydGVkIDogMCkgKyBCT1RfVFVSTl9ERUxBWV9NUztcclxufVxyXG5cclxuLyoqIFNob3J0ZXN0IHR1cm4gdGltZXIgdGhlIHNlcnZlciBlbmZvcmNlcywgd2hhdGV2ZXIgYSByb29tIHdhcyBjcmVhdGVkIHdpdGguICovXHJcbmV4cG9ydCBjb25zdCBNSU5fVFVSTl9USU1FUl9TRUMgPSAxMDtcclxuXHJcbi8qKlxyXG4gKiBFcG9jaCBtcyBieSB3aGljaCB0aGUgY3VycmVudCBodW1hbiBwbGF5ZXIgbXVzdCBmaW5pc2ggdGhlaXIgdHVybiwgb3IgbnVsbFxyXG4gKiB3aGVuIG5vIGRlYWRsaW5lIGFwcGxpZXMgKGJvdHMsIGF1Y3Rpb25zLCBhIGZpbmlzaGVkIG9yIHdhaXRpbmcgZ2FtZSkuXHJcbiAqIFRoZSBjbG9jayBzdGFydHMgYWdhaW4gYXQgZXZlcnkgbmV3IHR1cm4gKHR1cm5TdGFydGVkQXQpLlxyXG4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIHR1cm5EZWFkbGluZUF0KHN0YXRlOiBTdG9yZWRSb29tU3RhdGUsIHR1cm5UaW1lclNlYzogbnVtYmVyKTogbnVtYmVyIHwgbnVsbCB7XHJcbiAgaWYgKCFbXCJyb2xsXCIsIFwiYWN0aW9uXCIsIFwiZXZlbnRfY2FyZF9jaG9pY2VcIl0uaW5jbHVkZXMoc3RhdGUudHVyblBoYXNlKSkgcmV0dXJuIG51bGw7XHJcbiAgaWYgKHN0YXRlLndpbm5lckdhbWVQbGF5ZXJJZCAhPT0gbnVsbCkgcmV0dXJuIG51bGw7XHJcbiAgY29uc3QgY3VycmVudCA9IHN0YXRlLnBsYXllcnMuZmluZCgocCkgPT4gcC5pZCA9PT0gc3RhdGUuY3VycmVudFR1cm5HYW1lUGxheWVySWQpO1xyXG4gIGlmICghY3VycmVudCB8fCBjdXJyZW50LmlzQm90IHx8IGN1cnJlbnQuaXNCYW5rcnVwdCkgcmV0dXJuIG51bGw7XHJcbiAgY29uc3Qgc3RhcnRlZCA9IERhdGUucGFyc2Uoc3RhdGUudHVyblN0YXJ0ZWRBdCA/PyBcIlwiKTtcclxuICBpZiAoIU51bWJlci5pc0Zpbml0ZShzdGFydGVkKSkgcmV0dXJuIG51bGw7XHJcbiAgY29uc3Qgc2Vjb25kcyA9IE1hdGgubWF4KE1JTl9UVVJOX1RJTUVSX1NFQywgTWF0aC5mbG9vcih0dXJuVGltZXJTZWMpIHx8IDApO1xyXG4gIHJldHVybiBzdGFydGVkICsgc2Vjb25kcyAqIDEwMDA7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBUaGUgY3VycmVudCBwbGF5ZXIgbGV0IHRoZSB0dXJuIHRpbWVyIHJ1biBvdXQ6IHRoZXkgYXJlIG91dCBvZiB0aGUgbWF0Y2guXHJcbiAqIExpa2UgYSBiYW5rcnVwdGN5LCB0aGVpciBjYXNoIGFuZCBhc3NldHMgZ28gYmFjayB0byB0aGUgYmFuazsgdGhlIHR1cm4gbW92ZXMgb24uXHJcbiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gZWxpbWluYXRlRm9yVGltZW91dChzdGF0ZTogU3RvcmVkUm9vbVN0YXRlKTogdm9pZCB7XHJcbiAgY29uc3QgZ3AgPSBzdGF0ZS5wbGF5ZXJzLmZpbmQoKHApID0+IHAuaWQgPT09IHN0YXRlLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkKTtcclxuICBpZiAoIWdwIHx8IGdwLmlzQmFua3J1cHQpIHJldHVybjtcclxuICBhZGRMb2coc3RhdGUsIFwic3lzdGVtXCIsIGAke2dwLnVzZXJuYW1lfSBcdTA0M0RcdTA0MzUgXHUwNDM3XHUwNDQwXHUwNDNFXHUwNDMxXHUwNDM4XHUwNDMyIFx1MDQ0NVx1MDQ1Nlx1MDQzNCBcdTA0MzJcdTA0NDdcdTA0MzBcdTA0NDFcdTA0M0RcdTA0M0U6IFx1MDQ0N1x1MDQzMFx1MDQ0MSBcdTA0MzJcdTA0MzhcdTA0MzlcdTA0NDhcdTA0M0VcdTA0MzIsIFx1MDQzM1x1MDQ0MFx1MDQzMFx1MDQzMlx1MDQzNVx1MDQ0Nlx1MDQ0QyBcdTA0MzJcdTA0MzhcdTA0MzFcdTA0NDNcdTA0MzJcdTA0MzBcdTA0NTQgXHUwNDM3IFx1MDQzQ1x1MDQzMFx1MDQ0Mlx1MDQ0N1x1MDQ0My5gKTtcclxuICBkZWxldGUgc3RhdGUucGVuZGluZ0V2ZW50Q2FyZENob2ljZTtcclxuICBkZWNsYXJlUGxheWVyQmFua3J1cHRjeShzdGF0ZSwgZ3ApO1xyXG4gIGlmICgoc3RhdGUudHVyblBoYXNlIGFzIHN0cmluZykgIT09IFwiZmluaXNoZWRcIikgYWR2YW5jZVR1cm4oc3RhdGUpO1xyXG59XHJcblxyXG4vKipcclxuICogVGFrZXMgYSBwbGF5ZXIgb3V0IG9mIGEgcnVubmluZyBtYXRjaCAocmVtb3ZlZCBieSBhbiBhZG1pbiwgb3IgdGhlaXIgcHJvZmlsZVxyXG4gKiB3YXMgZGVsZXRlZCkuIFRoZWlyIGFzc2V0cyBnbyBiYWNrIHRvIHRoZSBiYW5rLCB0aGVpciBvcGVuIHRyYWRlcyBhbmQgYmlkcyBhcmVcclxuICogY2FuY2VsbGVkLCBhbmQgdGhlIHR1cm4gbW92ZXMgb24gaWYgaXQgd2FzIHRoZWlycy4gUmV0dXJucyBmYWxzZSBpZiB0aGVyZSB3YXNcclxuICogbm90aGluZyB0byBkby5cclxuICovXHJcbmV4cG9ydCBmdW5jdGlvbiByZW1vdmVQbGF5ZXJGcm9tTWF0Y2goc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSwgZ2FtZVBsYXllcklkOiBudW1iZXIsIHJlYXNvbjogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgY29uc3QgZ3AgPSBzdGF0ZS5wbGF5ZXJzLmZpbmQoKHApID0+IHAuaWQgPT09IGdhbWVQbGF5ZXJJZCk7XHJcbiAgaWYgKCFncCB8fCBncC5pc0JhbmtydXB0IHx8IHN0YXRlLnR1cm5QaGFzZSA9PT0gXCJmaW5pc2hlZFwiKSByZXR1cm4gZmFsc2U7XHJcbiAgY29uc3Qgd2FzQ3VycmVudCA9IHN0YXRlLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkID09PSBncC5pZDtcclxuICBjb25zdCBwaGFzZUJlZm9yZSA9IHN0YXRlLnR1cm5QaGFzZTtcclxuXHJcbiAgYWRkTG9nKHN0YXRlLCBcInN5c3RlbVwiLCBgJHtncC51c2VybmFtZX06ICR7cmVhc29ufWApO1xyXG4gIGZvciAoY29uc3QgdHJhZGUgb2Ygc3RhdGUucGVuZGluZ1RyYWRlcykge1xyXG4gICAgaWYgKHRyYWRlLnN0YXR1cyA9PT0gXCJwZW5kaW5nXCIgJiYgKHRyYWRlLmZyb21HYW1lUGxheWVySWQgPT09IGdwLmlkIHx8IHRyYWRlLnRvR2FtZVBsYXllcklkID09PSBncC5pZCkpIHtcclxuICAgICAgdHJhZGUuc3RhdHVzID0gXCJkZWNsaW5lZFwiO1xyXG4gICAgfVxyXG4gIH1cclxuICBpZiAoc3RhdGUuYWN0aXZlQXVjdGlvbj8uaGlnaGVzdEJpZGRlcklkID09PSBncC5pZCkge1xyXG4gICAgc3RhdGUuYWN0aXZlQXVjdGlvbi5oaWdoZXN0QmlkZGVySWQgPSBudWxsO1xyXG4gICAgc3RhdGUuYWN0aXZlQXVjdGlvbi5oaWdoZXN0QmlkZGVyTmFtZSA9IG51bGw7XHJcbiAgfVxyXG5cclxuICBkZWNsYXJlUGxheWVyQmFua3J1cHRjeShzdGF0ZSwgZ3ApO1xyXG4gIGlmICgoc3RhdGUudHVyblBoYXNlIGFzIHN0cmluZykgPT09IFwiZmluaXNoZWRcIikgcmV0dXJuIHRydWU7XHJcbiAgaWYgKHdhc0N1cnJlbnQpIHtcclxuICAgIGRlbGV0ZSBzdGF0ZS5wZW5kaW5nRXZlbnRDYXJkQ2hvaWNlO1xyXG4gICAgaWYgKHBoYXNlQmVmb3JlID09PSBcImF1Y3Rpb25cIikgc3RhdGUuYWN0aXZlQXVjdGlvbiA9IG51bGw7XHJcbiAgICBhZHZhbmNlVHVybihzdGF0ZSk7XHJcbiAgfSBlbHNlIHtcclxuICAgIC8vIFNvbWVvbmUgZWxzZSdzIHR1cm4gZ29lcyBvbiBleGFjdGx5IHdoZXJlIGl0IHdhcy5cclxuICAgIHN0YXRlLnR1cm5QaGFzZSA9IHBoYXNlQmVmb3JlO1xyXG4gIH1cclxuICByZXR1cm4gdHJ1ZTtcclxufVxyXG5cclxuLyoqIFBsYXlzIHRoZSB3YWl0aW5nIGJvdCdzIHdob2xlIHR1cm4sIHRoZW4gcGFzc2VzIHRoZSB0dXJuIG9uLiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gcnVuUGVuZGluZ0JvdFR1cm4oc3RhdGU6IFN0b3JlZFJvb21TdGF0ZSwgY3JlZGl0TGltaXQ6IG51bWJlcik6IHZvaWQge1xyXG4gIGlmICghaXNCb3RUdXJuUGVuZGluZyhzdGF0ZSkpIHJldHVybjtcclxuICBjb25zdCBib3QgPSBzdGF0ZS5wbGF5ZXJzLmZpbmQoKHApID0+IHAuaWQgPT09IHN0YXRlLmN1cnJlbnRUdXJuR2FtZVBsYXllcklkKSE7XHJcbiAgZXhlY3V0ZVNpbmdsZUJvdFR1cm4oc3RhdGUsIGJvdCwgY3JlZGl0TGltaXQpO1xyXG4gIGlmIChzdGF0ZS53aW5uZXJHYW1lUGxheWVySWQgIT09IG51bGwgfHwgKHN0YXRlLnR1cm5QaGFzZSBhcyBzdHJpbmcpID09PSBcImZpbmlzaGVkXCIpIHJldHVybjtcclxuICBhZHZhbmNlVHVybihzdGF0ZSk7XHJcbn1cclxuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUFBLFNBQVMsTUFBTSxVQUFVLFlBQVksaUJBQWlCO0FBQ3RELE9BQU8sWUFBWTs7O0FDbUNaLElBQU0sYUFBYTtBQUNuQixJQUFNLGlCQUFpQjtBQUN2QixJQUFNLGlCQUFpQjtBQUV2QixJQUFNLG1CQUFtQjtBQUV6QixJQUFNLGtCQUFrQjtBQUd4QixTQUFTLG1CQUFtQixJQUErQjtBQUNoRSxTQUFPLEdBQUcsVUFBVSxHQUFHLGFBQWE7QUFDdEM7QUFHTyxTQUFTLGVBQWUsT0FBd0IsSUFBdUQ7QUFDNUcsTUFBSSxNQUFNLDRCQUE0QixHQUFHLE1BQU0sTUFBTSxjQUFjLFFBQVE7QUFDekUsV0FBTyxFQUFFLElBQUksT0FBTyxPQUFPLG1PQUErQztBQUFBLEVBQzVFO0FBQ0EsTUFBSSxDQUFDLEdBQUcsT0FBUSxRQUFPLEVBQUUsSUFBSSxPQUFPLE9BQU8sK0VBQW1CO0FBQzlELE1BQUksQ0FBQyxVQUFVLElBQUksZ0JBQWdCLEdBQUc7QUFDcEMsV0FBTyxFQUFFLElBQUksT0FBTyxPQUFPLG9EQUFZLE9BQU8sZ0JBQWdCLENBQUMsME1BQTBDO0FBQUEsRUFDM0c7QUFDQSxLQUFHLFNBQVM7QUFDWixLQUFHLFlBQVk7QUFDZixTQUFPLE9BQU8sU0FBUyxHQUFHLEdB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RSxFQUFFLGFBQWEsSUFBSSxrQkFBa0IsR0FBRyxDQUFDLE1BQU0sRUFBRSxhQUFhLElBQUksa0JBQWtCLEdBQUcsQ0FBQyxFQUFFLEVBQUUsQ0FBQztBQUNoRztBQUNBLFVBQUksT0FBTyxhQUFhLFNBQVU7QUFBQSxJQUNwQztBQUNBLE1BQUUsV0FBVyw2QkFBNkIsVUFBVSxPQUFPLEtBQUssUUFBUTtBQUN4RSxXQUFPLEdBQUcsYUFBYSxRQUFRLEtBQUssd0JBQXdCLFVBQVUsSUFBSSxLQUFLLEVBQUU7QUFBQSxFQUNuRixDQUFDO0FBRUQsT0FBSyw2REFBNkQsTUFBTTtBQUN0RSxVQUFNLElBQUksS0FBSyxDQUFDLE9BQU8sR0FBRyxFQUFFLE9BQU8sTUFBTSxVQUFVLFNBQVMsQ0FBQyxHQUFHLE9BQU8sQ0FBQyxDQUFDLENBQUM7QUFDMUUsVUFBTSxDQUFDLEdBQUcsQ0FBQyxJQUFJLFlBQVksQ0FBQztBQUM1QixTQUFLLEdBQUcsRUFBRSxRQUFRLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQztBQUN6QixXQUFPLEdBQUcsbUJBQW1CLEdBQUcsRUFBRSxRQUFRLENBQUMsR0FBRyxDQUFDLElBQUksRUFBRSxLQUFLO0FBQUEsRUFDNUQsQ0FBQztBQUNILENBQUM7QUFHRCxTQUFTLDZCQUE2QixNQUFNO0FBQzFDLE9BQUssaUZBQWlGLE1BQU07QUFDMUYsVUFBTSxJQUFJLEtBQUssQ0FBQyxPQUFPLENBQUMsR0FBRyxPQUFPLEdBQUcsRUFBRSxNQUFNLElBQVUsQ0FBQyxHQUFHLE9BQU8sQ0FBQyxDQUFDLENBQUM7QUFDckUsTUFBRSxRQUFRLEVBQUUsWUFBWSxLQUFTLGNBQWMsS0FBSyxZQUFZLEVBQUU7QUFDbEUsTUFBRSxjQUFjO0FBQ2hCLGdCQUFZLENBQUM7QUFDYixnQkFBWSxDQUFDO0FBQ2IsV0FBTyxNQUFNLEVBQUUsYUFBYSxDQUFDO0FBQzdCLGdCQUFZLENBQUM7QUFDYixXQUFPLE1BQU0sRUFBRSxhQUFhLENBQUM7QUFDN0IsV0FBTyxNQUFNLEVBQUUseUJBQXlCLENBQUM7QUFDekMsZ0JBQVksQ0FBQztBQUNiLGdCQUFZLENBQUM7QUFDYixXQUFPLFNBQVMsRUFBRSxXQUFXLFVBQVU7QUFDdkMsZ0JBQVksQ0FBQztBQUNiLFdBQU8sTUFBTSxFQUFFLFdBQVcsVUFBVTtBQUNwQyxXQUFPLE1BQU0sRUFBRSxvQkFBb0IsQ0FBQztBQUNwQyxXQUFPLE1BQU0sRUFBRSxhQUFhLENBQUM7QUFBQSxFQUMvQixDQUFDO0FBRUQsT0FBSyx5Q0FBeUMsTUFBTTtBQUNsRCxVQUFNLElBQUksS0FBSztBQUNmLE1BQUUsUUFBUSxFQUFFLFlBQVksS0FBUyxjQUFjLEtBQUssWUFBWSxFQUFFO0FBQ2xFLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxJQUFLLGFBQVksQ0FBQztBQUN6QyxXQUFPLFNBQVMsRUFBRSxXQUFXLFVBQVU7QUFBQSxFQUN6QyxDQUFDO0FBQ0gsQ0FBQzsiLAogICJuYW1lcyI6IFsidGlsZSIsICJwbGF5ZXIiLCAidCJdCn0K
