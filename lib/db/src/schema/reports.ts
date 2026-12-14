import { index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

/** Bug reports and messages from players: from the in-game form or written to the Telegram bot. */
export const bugReportsTable = pgTable("bug_reports", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").references(() => playersTable.id, { onDelete: "set null" }),
  username: text("username").notNull(),
  /** "game" (the in-game form) or "telegram" (a message to the bot). */
  source: text("source").notNull().default("game"),
  text: text("text").notNull(),
  roomId: integer("room_id"),
  page: text("page"),
  userAgent: text("user_agent"),
  ip: text("ip"),
  /** Telegram chat of the sender, so a reply can reach them. */
  telegramChatId: text("telegram_chat_id"),
  /** Id of the notice the bot sent the owner; replying to it answers the sender. */
  notifyMessageId: text("notify_message_id"),
  status: text("status").notNull().default("new"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("bug_reports_created_idx").on(t.createdAt)]);

export type BugReportRow = typeof bugReportsTable.$inferSelect;
