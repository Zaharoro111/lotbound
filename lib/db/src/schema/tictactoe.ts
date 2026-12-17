import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

export type TttMark = "X" | "O";
export type TttCell = TttMark | "";

export interface TttPlayer {
  /** "p<playerId>" for people, "bot<n>" for bots. */
  id: string;
  playerId: number | null;
  name: string;
  avatar: string;
  isBot: boolean;
}

export interface TttMatch {
  id: number;
  round: number;
  /** Player ids; `x` is the one playing crosses in the current game. */
  a: string;
  b: string;
  x: string;
  board: TttCell[];
  turn: TttMark;
  /** Drawn games so far: a draw is replayed with the other player starting. */
  draws: number;
  winner: string | null;
  winLine: number[] | null;
  turnStartedAt: string;
}

export interface TttState {
  status: "waiting" | "playing" | "finished";
  players: TttPlayer[];
  round: number;
  matches: TttMatch[];
  /** Who went through a round without playing (odd number of players). */
  byes: { round: number; player: string }[];
  champion: string | null;
  nextMatchId: number;
  nextBotId: number;
}

/** Tic-tac-toe tournaments for 2–6 players: knockout rounds of 1-vs-1 games. */
export const tttLobbiesTable = pgTable(
  "ttt_lobbies",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    hostPlayerId: integer("host_player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("waiting"),
    state: jsonb("state").$type<TttState>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ttt_lobbies_status_idx").on(table.status, table.updatedAt)],
);

export type TttLobbyRow = typeof tttLobbiesTable.$inferSelect;
