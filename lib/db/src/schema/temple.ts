import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

/** Every temple offering: what was given and what the temple answered. */
export const templeOfferingsTable = pgTable(
  "temple_offerings",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    requestId: text("request_id").notNull(),
    gems: integer("gems").notNull(),
    outcome: text("outcome").notNull(),
    hours: integer("hours").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("temple_offerings_player_request_uq").on(table.playerId, table.requestId),
    index("temple_offerings_created_idx").on(table.createdAt),
  ],
);

export type TempleOfferingRow = typeof templeOfferingsTable.$inferSelect;
