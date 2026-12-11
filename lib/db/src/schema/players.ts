import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const playersTable = pgTable("players", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  role: text("role").notNull().default("player"),
  language: text("language").notNull().default("uk"),
  coins: integer("coins").notNull().default(10000000),
  gems: integer("gems").notNull().default(200),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  rating: integer("rating").notNull().default(1000),
  wins: integer("wins").notNull().default(0),
  gamesPlayed: integer("games_played").notNull().default(0),
  isVip: boolean("is_vip").notNull().default(false),
  vipExpiresAt: timestamp("vip_expires_at", { withTimezone: true }),
  battlePassTier: integer("battle_pass_tier").notNull().default(1),
  battlePassXp: integer("battle_pass_xp").notNull().default(0),
  battlePassPremium: boolean("battle_pass_premium").notNull().default(false),
  activeTitle: text("active_title").notNull().default("rookie"),
  equippedTokenSkin: text("equipped_token_skin").notNull().default("classic_gold"),
  equippedDiceSkin: text("equipped_dice_skin").notNull().default("ivory_classic"),
  equippedBoardTheme: text("equipped_board_theme").notNull().default("rentoria_midnight"),
  equippedAvatar: text("equipped_avatar").notNull().default("none"),
  equippedAvatarFrame: text("equipped_avatar_frame").notNull().default("none"),
  equippedNicknameEffect: text("equipped_nickname_effect").notNull().default("none"),
  equippedAvatarEffect: text("equipped_avatar_effect").notNull().default("none"),
  ownedItemIds: integer("owned_item_ids").array().notNull().default([]),
  isMuted: boolean("is_muted").notNull().default(false),
  isBanned: boolean("is_banned").notNull().default(false),
  banReason: text("ban_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Last request from this player (updated at most every few minutes). */
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  /** Temple: "blessing" (+15%) or "curse" (-15%) to Start, jackpot and casino winnings, until templeEffectUntil. */
  templeEffect: text("temple_effect"),
  templeEffectUntil: timestamp("temple_effect_until", { withTimezone: true }),
});

export const insertPlayerSchema = createInsertSchema(playersTable).omit({
  id: true,
  createdAt: true,
});
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type PlayerRow = typeof playersTable.$inferSelect;
