import { and, eq, gte, lte, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, playersTable, weeklyCheckinsTable } from "@workspace/db";
import {
  ClaimWeeklyCheckinResponse,
  GetWeeklyCheckinResponse,
} from "@workspace/api-zod";
import { getActivePlayer } from "../lib/session";
import {
  getKyivWeek,
  shiftCalendarDate,
  WEEKLY_CHECKIN_REWARDS,
  WEEKLY_CHECKIN_TOTAL_GEMS,
} from "../lib/weekly-checkin";

const router: IRouter = Router();

async function getWeeklyCheckinState(playerId: number, week = getKyivWeek()) {
  const [player] = await db
    .select({ gems: playersTable.gems })
    .from(playersTable)
    .where(eq(playersTable.id, playerId));
  const claims = await db
    .select({ claimedOn: weeklyCheckinsTable.claimedOn, rewardGems: weeklyCheckinsTable.rewardGems })
    .from(weeklyCheckinsTable)
    .where(and(
      eq(weeklyCheckinsTable.playerId, playerId),
      gte(weeklyCheckinsTable.claimedOn, week.weekStartDate),
      lte(weeklyCheckinsTable.claimedOn, week.weekEndDate),
    ));
  const claimsByDate = new Map(claims.map((claim) => [claim.claimedOn, claim.rewardGems]));

  return {
    weekStartDate: week.weekStartDate,
    todayDate: week.todayDate,
    currentDayIndex: week.currentDayIndex,
    days: WEEKLY_CHECKIN_REWARDS.map((rewardGems, dayIndex) => {
      const date = shiftCalendarDate(week.weekStartDate, dayIndex);
      return {
        date,
        dayIndex,
        rewardGems,
        claimed: claimsByDate.has(date),
      };
    }),
    gemsBalance: player?.gems ?? 0,
    claimedGems: claims.reduce((sum, claim) => sum + claim.rewardGems, 0),
    totalWeekGems: WEEKLY_CHECKIN_TOTAL_GEMS,
  };
}

router.get("/rewards/weekly", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const state = await getWeeklyCheckinState(player.id);
  res.json(GetWeeklyCheckinResponse.parse(state));
});

router.post("/rewards/weekly/claim", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const week = getKyivWeek();
  const rewardGems = WEEKLY_CHECKIN_REWARDS[week.currentDayIndex] ?? 0;

  const awardedGems = await db.transaction(async (tx) => {
    const [claim] = await tx
      .insert(weeklyCheckinsTable)
      .values({
        playerId: player.id,
        claimedOn: week.todayDate,
        rewardGems,
      })
      .onConflictDoNothing()
      .returning({ id: weeklyCheckinsTable.id });

    if (!claim) return 0;

    await tx
      .update(playersTable)
      .set({ gems: sql`${playersTable.gems} + ${rewardGems}` })
      .where(eq(playersTable.id, player.id));
    return rewardGems;
  });

  const state = await getWeeklyCheckinState(player.id, week);
  res.json(ClaimWeeklyCheckinResponse.parse({ state, awardedGems }));
});

export default router;
