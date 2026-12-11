import {
  date,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { playersTable } from "./players";
import { roomsTable } from "./rooms";
import { storeItemsTable } from "./store";

export const clansTable = pgTable("clans", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  tag: text("tag").notNull().unique(),
  description: text("description").notNull().default(""),
  createdBy: integer("created_by").notNull().references(() => playersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clanMembershipsTable = pgTable(
  "clan_memberships",
  {
    id: serial("id").primaryKey(),
    clanId: integer("clan_id").notNull().references(() => clansTable.id, { onDelete: "cascade" }),
    playerId: integer("player_id").notNull().unique().references(() => playersTable.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("clan_memberships_clan_player_uq").on(table.clanId, table.playerId)],
);

export const clanInvitesTable = pgTable(
  "clan_invites",
  {
    id: serial("id").primaryKey(),
    clanId: integer("clan_id").notNull().references(() => clansTable.id, { onDelete: "cascade" }),
    inviterId: integer("inviter_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    inviteePlayerId: integer("invitee_player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("clan_invites_clan_invitee_uq").on(table.clanId, table.inviteePlayerId)],
);

export const clanMatchResultsTable = pgTable(
  "clan_match_results",
  {
    id: serial("id").primaryKey(),
    clanId: integer("clan_id").notNull().references(() => clansTable.id, { onDelete: "cascade" }),
    playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    roomId: integer("room_id").notNull().references(() => roomsTable.id, { onDelete: "cascade" }),
    weekStart: date("week_start", { mode: "string" }).notNull(),
    points: integer("points").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("clan_match_results_room_player_uq").on(table.roomId, table.playerId)],
);

export const clanAwardsTable = pgTable(
  "clan_awards",
  {
    id: serial("id").primaryKey(),
    clanId: integer("clan_id").notNull().references(() => clansTable.id, { onDelete: "cascade" }),
    weekStart: date("week_start", { mode: "string" }).notNull(),
    place: integer("place").notNull(),
    itemId: integer("item_id").notNull().references(() => storeItemsTable.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("clan_awards_clan_week_uq").on(table.clanId, table.weekStart),
    uniqueIndex("clan_awards_week_place_uq").on(table.weekStart, table.place),
  ],
);

export type ClanRow = typeof clansTable.$inferSelect;
