import { boolean, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

/** The site-wide chat (not tied to a room). */
export const globalChatMessagesTable = pgTable(
  "global_chat_messages",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").references(() => playersTable.id, { onDelete: "set null" }),
    username: text("username").notNull(),
    role: text("role").notNull().default("player"),
    isVip: boolean("is_vip").notNull().default(false),
    avatar: text("avatar").notNull().default("none"),
    text: text("text").notNull(),
    /** Sticker id (e.g. "coin.hi") when the message is a sticker; text is then empty. */
    sticker: text("sticker"),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("global_chat_player_idx").on(table.playerId, table.id)],
);

export type GlobalChatMessageRow = typeof globalChatMessagesTable.$inferSelect;
