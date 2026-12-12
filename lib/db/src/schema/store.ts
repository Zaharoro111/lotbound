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

/** A donation the player started in the store: they pay `amountUah` into the monobank jar with `code` in the comment. */
export const donationPaymentsTable = pgTable("donation_payments", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  playerId: integer("player_id").references(() => playersTable.id, { onDelete: "set null" }),
  username: text("username").notNull(),
  itemId: integer("item_id").notNull().references(() => storeItemsTable.id),
  itemName: text("item_name").notNull(),
  amountUah: integer("amount_uah").notNull(),
  // pending -> paid (item granted) | expired
  status: text("status").notNull().default("pending"),
  paidKop: integer("paid_kop"),
  monoTxId: text("mono_tx_id"),
  confirmedBy: text("confirmed_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
});

/** Every top-up of the monobank jar the server has seen (from the statement API), matched to a payment or not. */
export const monoJarTransactionsTable = pgTable("mono_jar_transactions", {
  id: text("id").primaryKey(),
  amountKop: integer("amount_kop").notNull(),
  comment: text("comment").notNull().default(""),
  description: text("description").notNull().default(""),
  matchedCode: text("matched_code"),
  txTime: timestamp("tx_time", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DonationPaymentRow = typeof donationPaymentsTable.$inferSelect;

/** A paid pack waiting in the player's inventory: its contents are given when the player opens it. */
export const playerPacksTable = pgTable("player_packs", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
  itemId: integer("item_id").notNull().references(() => storeItemsTable.id),
  itemName: text("item_name").notNull(),
  source: text("source").notNull().default("monobank"),
  paymentCode: text("payment_code"),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
