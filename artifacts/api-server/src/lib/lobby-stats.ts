import { eq, gte, inArray, sql } from "drizzle-orm";
import { db, playersTable, roomsTable, siteSettingsTable } from "@workspace/db";

/**
 * The four lobby widgets. Each counter is either live ("auto") or a number the admin
 * sets by hand ("manual"). The prize is the real weekly tournament prize: changing it
 * changes what the next tournament pays.
 */
export type WidgetSetting = { mode: "auto" | "manual"; value: number };
export interface LobbyStatsSettings {
  online: WidgetSetting;
  rooms: WidgetSetting;
  games: WidgetSetting;
  prize: number;
}

export const DEFAULT_TOURNAMENT_PRIZE = 25_000_000;
const KEY = "lobby_stats";
const ONLINE_WINDOW_MS = 10 * 60_000;

export const DEFAULT_LOBBY_STATS: LobbyStatsSettings = {
  online: { mode: "auto", value: 0 },
  rooms: { mode: "auto", value: 0 },
  games: { mode: "auto", value: 0 },
  prize: DEFAULT_TOURNAMENT_PRIZE,
};

function widget(raw: unknown): WidgetSetting {
  const w = raw as Partial<WidgetSetting> | undefined;
  const value = Number(w?.value);
  return {
    mode: w?.mode === "manual" ? "manual" : "auto",
    value: Number.isSafeInteger(value) && value >= 0 ? value : 0,
  };
}

export function normalizeLobbyStats(raw: unknown): LobbyStatsSettings {
  const r = (raw ?? {}) as Record<string, unknown>;
  const prize = Number(r.prize);
  return {
    online: widget(r.online),
    rooms: widget(r.rooms),
    games: widget(r.games),
    prize: Number.isSafeInteger(prize) && prize >= 0 && prize <= 2_000_000_000 ? prize : DEFAULT_TOURNAMENT_PRIZE,
  };
}

export async function readLobbyStats(): Promise<LobbyStatsSettings> {
  const [row] = await db.select().from(siteSettingsTable).where(eq(siteSettingsTable.key, KEY));
  if (!row) return DEFAULT_LOBBY_STATS;
  try {
    return normalizeLobbyStats(JSON.parse(row.value));
  } catch {
    return DEFAULT_LOBBY_STATS;
  }
}

export async function saveLobbyStats(settings: LobbyStatsSettings): Promise<void> {
  const value = JSON.stringify(settings);
  await db
    .insert(siteSettingsTable)
    .values({ key: KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: siteSettingsTable.key, set: { value, updatedAt: new Date() } });
}

export async function getTournamentPrize(): Promise<number> {
  return (await readLobbyStats()).prize;
}

/** Live values: players active in the last 10 minutes, tables open now, matches finished. */
export async function liveLobbyStats(): Promise<{ online: number; rooms: number; games: number }> {
  const since = new Date(Date.now() - ONLINE_WINDOW_MS);
  const [[online], [rooms], [games]] = await Promise.all([
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(playersTable).where(gte(playersTable.lastSeenAt, since)),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(roomsTable).where(inArray(roomsTable.status, ["waiting", "playing"])),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(roomsTable).where(eq(roomsTable.status, "finished")),
  ]);
  return { online: online?.n ?? 0, rooms: rooms?.n ?? 0, games: games?.n ?? 0 };
}

export async function shownLobbyStats() {
  const [settings, live] = await Promise.all([readLobbyStats(), liveLobbyStats()]);
  const pick = (w: WidgetSetting, auto: number) => (w.mode === "manual" ? w.value : auto);
  return {
    online: pick(settings.online, live.online),
    rooms: pick(settings.rooms, live.rooms),
    games: pick(settings.games, live.games),
    prize: settings.prize,
  };
}
