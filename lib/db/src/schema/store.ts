import { pgTable, serial, text, integer, boolean, doublePrecision, timestamp } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

export const storeItemsTable = pgTable("store_items", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  category: text("category").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  priceUsd: doublePrecision("price_usd").notNull().default(0),
  priceGems: integer("price_gems").notNull().default(0),
  gemsReward: integer("gems_reward").notNull().default(0),
  coinsReward: integer("coins_reward").notNull().default(0),
  vipDays: integer("vip_days").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  isPopular: boolean("is_popular").notNull().default(false),
  rarity: text("rarity").notNull().default("common"),
  isRoulettePrize: boolean("is_roulette_prize").notNull().default(false),
  isVipExclusive: boolean("is_vip_exclusive").notNull().default(false),
  badgeText: text("badge_text"),
  balanceNote: text("balance_note").notNull().default("Fair play: no ranked combat advantage"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const donationOrdersTable = pgTable("donation_orders", {
  id: serial("id").primaryKey(),
  // Null once the player's profile is deleted; the order stays for revenue history.
  playerId: integer("player_id").references(() => playersTable.id, { onDelete: "set null" }),
  username: text("username").notNull(),
  itemId: integer("item_id").notNull().references(() => storeItemsTable.id),
  itemName: text("item_name").notNull(),
  paymentMethod: text("payment_method").notNull(),
  amountUsd: doublePrecision("amount_usd").notNull().default(0),
  amountGems: integer("amount_gems").notNull().default(0),
  status: text("status").notNull().default("completed"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type StoreItemRow = typeof storeItemsTable.$inferSelect;
export type DonationOrderRow = typeof donationOrdersTable.$inferSelect;
