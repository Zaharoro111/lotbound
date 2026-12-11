import { date, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

export const weeklyCheckinsTable = pgTable(
  "weekly_checkins",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    claimedOn: date("claimed_on", { mode: "string" }).notNull(),
    rewardGems: integer("reward_gems").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("weekly_checkins_player_day_uq").on(table.playerId, table.claimedOn)],
);

export const battlePassTaskProgressTable = pgTable(
  "battle_pass_task_progress",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
    weekStartDate: date("week_start_date", { mode: "string" }).notNull(),
    taskKey: text("task_key").notNull(),
    progress: integer("progress").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("battle_pass_task_progress_player_week_task_uq").on(table.playerId, table.weekStartDate, table.taskKey)],
);

export type WeeklyCheckinRow = typeof weeklyCheckinsTable.$inferSelect;
export type BattlePassTaskProgressRow = typeof battlePassTaskProgressTable.$inferSelect;
