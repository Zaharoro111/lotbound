import { index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

/**
 * Who opened the game and from where, for the admin "Activity" window: the network
 * address, the country the host's proxy reports, the page that sent the visitor, the
 * portal the game was embedded in and the browser. Rows older than 90 days are removed.
 */
export const playerVisitsTable = pgTable("player_visits", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").references(() => playersTable.id, { onDelete: "set null" }),
  username: text("username"),
  /** "visit" (page opened), "guest" (new profile created) or "login" (admin sign-in). */
  kind: text("kind").notNull().default("visit"),
  ip: text("ip").notNull(),
  /** The proxy chain as received (X-Forwarded-For), to check the address when in doubt. */
  forwarded: text("forwarded"),
  country: text("country"),
  userAgent: text("user_agent"),
  referrer: text("referrer"),
  embed: text("embed"),
  path: text("path"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("player_visits_created_idx").on(t.createdAt), index("player_visits_player_idx").on(t.playerId, t.createdAt)]);

export type PlayerVisitRow = typeof playerVisitsTable.$inferSelect;
