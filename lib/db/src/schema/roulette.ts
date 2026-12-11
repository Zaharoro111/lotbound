import { integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { playersTable } from "./players";
import { storeItemsTable } from "./store";

export const rouletteSpinsTable = pgTable(
  "roulette_spins",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    requestId: text("request_id").notNull(),
    itemId: integer("item_id").notNull().references(() => storeItemsTable.id),
    costGems: integer("cost_gems").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("roulette_spins_player_request_uq").on(table.playerId, table.requestId)],
);

export type RouletteSpinRow = typeof rouletteSpinsTable.$inferSelect;
