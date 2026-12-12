import type { StoredBoardTile } from "@workspace/db";

/**
 * Room modes: each one changes the board and the economy of a match. Modes open with the
 * player's level; Property Draw is a weekend event (Saturday and Sunday, Kyiv time).
 * Staff can create any mode at any time.
 */
export const ROOM_MODES = ["classic", "quick", "blitz", "high_stakes", "crisis", "fortune", "jackpot_fever", "property_gamble"] as const;
export type RoomMode = (typeof ROOM_MODES)[number];

export interface ModeRules {
  minLevel: number;
  weekendOnly?: boolean;
  /** Luck-heavy modes are always casual. */
  rankedAllowed: boolean;
  startingCash: number;
  creditLimit: number;
  turnTimerSec: number;
  /** Paid for passing Start. */
  startBonus: number;
  priceMultiplier: number;
  rentMultiplier: number;
  houseCostMultiplier: number;
  /** Share of every rent that goes into the jackpot (only on boards with a jackpot tile). */
  jackpotShare: number;
  /** The match ends after this many rounds; the richest player wins. */
  roundLimit?: number;
}

export const QUICK_ROUND_LIMIT = 20;

const BASE: Omit<ModeRules, "minLevel" | "rankedAllowed"> = {
  startingCash: 2_000_000,
  creditLimit: 1_000_000,
  turnTimerSec: 60,
  startBonus: 200_000,
  priceMultiplier: 1,
  rentMultiplier: 1,
  houseCostMultiplier: 1,
  jackpotShare: 0.1,
};

export const MODE_RULES: Record<RoomMode, ModeRules> = {
  classic: { ...BASE, minLevel: 1, rankedAllowed: true },
  // A short first game: about 10-15 minutes, then the richest player wins.
  quick: { ...BASE, minLevel: 1, rankedAllowed: false, startingCash: 1_500_000, startBonus: 300_000, rentMultiplier: 1.5, houseCostMultiplier: 0.75, roundLimit: QUICK_ROUND_LIMIT },
  blitz: { ...BASE, minLevel: 2, rankedAllowed: true, startingCash: 1_500_000, turnTimerSec: 30, startBonus: 300_000, rentMultiplier: 1.5, houseCostMultiplier: 0.75 },
  high_stakes: { ...BASE, minLevel: 3, rankedAllowed: true, startingCash: 5_000_000, creditLimit: 3_000_000, startBonus: 400_000, priceMultiplier: 2, rentMultiplier: 2, houseCostMultiplier: 2 },
  crisis: { ...BASE, minLevel: 4, rankedAllowed: true, startingCash: 1_000_000, creditLimit: 2_000_000, startBonus: 100_000, priceMultiplier: 0.7, rentMultiplier: 0.7, houseCostMultiplier: 0.6 },
  fortune: { ...BASE, minLevel: 5, rankedAllowed: false },
  jackpot_fever: { ...BASE, minLevel: 6, rankedAllowed: false, jackpotShare: 0.25 },
  property_gamble: { ...BASE, minLevel: 1, rankedAllowed: false, weekendOnly: true },
};

export const MAX_MODE_LEVEL = Math.max(...Object.values(MODE_RULES).map((r) => r.minLevel));

export function isRoomMode(value: unknown): value is RoomMode {
  return typeof value === "string" && (ROOM_MODES as readonly string[]).includes(value);
}

/** Saturday or Sunday in Kyiv. */
export function isKyivWeekend(now = new Date()): boolean {
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Kyiv", weekday: "short" }).format(now);
  return day === "Sat" || day === "Sun";
}

export function modeAvailability(
  mode: RoomMode,
  player: { level: number; role: string },
  now = new Date(),
): { available: boolean; reason?: "level" | "weekend" } {
  if (player.role === "admin" || player.role === "moderator") return { available: true };
  const rules = MODE_RULES[mode];
  if (player.level < rules.minLevel) return { available: false, reason: "level" };
  if (rules.weekendOnly && !isKyivWeekend(now)) return { available: false, reason: "weekend" };
  return { available: true };
}

const round = (n: number) => Math.round(n / 1000) * 1000;

/** Applies a mode's prices, rents and special tiles to a fresh board. */
export function applyModeToBoard(mode: RoomMode, board: StoredBoardTile[]): StoredBoardTile[] {
  const r = MODE_RULES[mode];
  return board.map((tile) => {
    let t = { ...tile };
    if (t.price > 0) t.price = round(t.price * r.priceMultiplier);
    if (t.baseRent > 0) t.baseRent = round(t.baseRent * (t.type === "tax" ? r.priceMultiplier : r.rentMultiplier));
    if (t.houseCost > 0) t.houseCost = round(t.houseCost * r.houseCostMultiplier);
    if (mode === "fortune" && t.type === "tax") t = { ...t, key: "tile_fortune", type: "event", price: 0, baseRent: 0 };
    if (mode === "jackpot_fever" && (t.type === "free_parking" || t.type === "skip" || t.type === "back")) {
      t = { ...t, key: "tile_jackpot", type: "jackpot" };
    }
    return t;
  });
}

/** XP needed to reach a level: 2 → 200, 3 → 600, 4 → 1200, 5 → 2000, 6 → 3000. */
export const xpForLevel = (level: number) => 100 * level * (level - 1);

export function levelForXp(xp: number): number {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 25)) / 2));
}

/** XP for finishing a match without winning (the winner gets 250). */
export const MATCH_XP = 60;
