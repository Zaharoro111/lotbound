import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const moderationLogsTable = pgTable("moderation_logs", {
  id: serial("id").primaryKey(),
  actorUsername: text("actor_username").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  details: text("details").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ModerationLogRow = typeof moderationLogsTable.$inferSelect;

/** Small key/value store for game-wide settings (e.g. the lobby announcement). */
export const siteSettingsTable = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
