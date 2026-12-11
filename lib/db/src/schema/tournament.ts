import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

/** Weekly tournament wins against strong bots. One paid win per player per week. */
export const tournamentWinsTable = pgTable(
  "tournament_wins",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    week: text("week").notNull(),
    roomId: integer("room_id").notNull(),
    prize: integer("prize").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("tournament_wins_player_week_uq").on(table.playerId, table.week),
    index("tournament_wins_week_idx").on(table.week),
  ],
);

export type TournamentWinRow = typeof tournamentWinsTable.$inferSelect;
