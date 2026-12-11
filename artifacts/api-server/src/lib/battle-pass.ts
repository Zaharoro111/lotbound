import { and, eq, inArray } from "drizzle-orm";
import {
  battlePassTaskProgressTable,
  db,
  playersTable,
  storeItemsTable,
} from "@workspace/db";
import { getKyivWeek } from "./weekly-checkin";

export const BATTLE_PASS_MAX_TIER = 30;
export const BATTLE_PASS_XP_PER_TIER = 1000;

export const BATTLE_PASS_TASKS = [
  { key: "rolls", target: 15, rewardXp: 250 },
  { key: "properties", target: 3, rewardXp: 300 },
  { key: "buildings", target: 2, rewardXp: 350 },
  { key: "trades", target: 1, rewardXp: 500 },
] as const;

type BattlePassTaskKey = (typeof BATTLE_PASS_TASKS)[number]["key"];
type RewardTrack = "free" | "all" | "premium";
type TierReward = { gems: number; itemSlug?: string; duplicateGems: number };
type BattlePassExecutor = Pick<typeof db, "select" | "update">;
type PlayerRow = typeof playersTable.$inferSelect;

const FREE_MILESTONE_ITEMS: Record<number, string> = {
  10: "roulette_common_neon_name",
  20: "roulette_rare_starlight_frame",
  30: "roulette_epic_prism_avatar",
};

const PREMIUM_MILESTONE_ITEMS: Record<number, string> = {
  5: "roulette_rare_aurora_name",
  15: "roulette_epic_golden_name",
  25: "roulette_legendary_phoenix_frame",
  30: "roulette_legendary_solar_name",
};
const REWARD_ITEM_SLUGS = [...new Set([
  ...Object.values(FREE_MILESTONE_ITEMS),
  ...Object.values(PREMIUM_MILESTONE_ITEMS),
])];

function getTierReward(tier: number, premium: boolean): TierReward {
  if (tier <= 1) return { gems: 0, duplicateGems: 0 };
  const itemSlug = (premium ? PREMIUM_MILESTONE_ITEMS : FREE_MILESTONE_ITEMS)[tier];
  if (premium) {
    return {
      gems: tier % 5 === 0 ? 50 : 20,
      itemSlug,
      duplicateGems: 120,
    };
  }
  return {
    gems: tier % 5 === 0 ? 50 : 15,
    itemSlug,
    duplicateGems: 100,
  };
}

export async function applyBattlePassTierRewards(
  executor: BattlePassExecutor,
  player: Pick<PlayerRow, "ownedItemIds">,
  fromTier: number,
  toTier: number,
  track: RewardTrack,
): Promise<{ gems: number; ownedItemIds: number[] }> {
  const rewardTiers = Array.from({ length: Math.max(0, toTier - fromTier) }, (_, i) => fromTier + i + 1);
  const slugs = new Set<string>();
  for (const tier of rewardTiers) {
    if (track === "free" || track === "all") {
      const itemSlug = getTierReward(tier, false).itemSlug;
      if (itemSlug) slugs.add(itemSlug);
    }
    if (track === "premium" || track === "all") {
      const itemSlug = getTierReward(tier, true).itemSlug;
      if (itemSlug) slugs.add(itemSlug);
    }
  }
  const items = slugs.size
    ? await executor.select({ id: storeItemsTable.id, slug: storeItemsTable.slug }).from(storeItemsTable).where(inArray(storeItemsTable.slug, [...slugs]))
    : [];
  const itemBySlug = new Map(items.map((item) => [item.slug, item.id]));
  const ownedItemIds = new Set(player.ownedItemIds ?? []);
  let gems = 0;

  const grant = (tier: number, premium: boolean) => {
    const reward = getTierReward(tier, premium);
    gems += reward.gems;
    if (!reward.itemSlug) return;
    const itemId = itemBySlug.get(reward.itemSlug);
    if (itemId && !ownedItemIds.has(itemId)) ownedItemIds.add(itemId);
    else gems += reward.duplicateGems;
  };

  for (const tier of rewardTiers) {
    if (track === "free" || track === "all") grant(tier, false);
    if (track === "premium" || track === "all") grant(tier, true);
  }
  return { gems, ownedItemIds: [...ownedItemIds] };
}

export async function recordBattlePassTaskProgress(playerId: number, taskKey: BattlePassTaskKey, amount = 1): Promise<void> {
  const task = BATTLE_PASS_TASKS.find((candidate) => candidate.key === taskKey);
  if (!task || amount <= 0) return;
  const weekStartDate = getKyivWeek().weekStartDate;

  await db.transaction(async (tx) => {
    const [player] = await tx.select().from(playersTable).where(eq(playersTable.id, playerId)).for("update");
    if (!player) return;

    await tx.insert(battlePassTaskProgressTable).values({
      playerId,
      weekStartDate,
      taskKey,
      progress: 0,
    }).onConflictDoNothing();

    const [taskProgress] = await tx.select().from(battlePassTaskProgressTable).where(and(
      eq(battlePassTaskProgressTable.playerId, playerId),
      eq(battlePassTaskProgressTable.weekStartDate, weekStartDate),
      eq(battlePassTaskProgressTable.taskKey, taskKey),
    )).for("update");
    if (!taskProgress || taskProgress.progress >= task.target) return;

    const nextProgress = Math.min(task.target, taskProgress.progress + amount);
    await tx.update(battlePassTaskProgressTable)
      .set({ progress: nextProgress, updatedAt: new Date() })
      .where(eq(battlePassTaskProgressTable.id, taskProgress.id));

    if (nextProgress < task.target || player.battlePassTier >= BATTLE_PASS_MAX_TIER) return;
    const totalXp = player.battlePassXp + task.rewardXp;
    const tiersGained = Math.floor(totalXp / BATTLE_PASS_XP_PER_TIER);
    const nextTier = Math.min(BATTLE_PASS_MAX_TIER, player.battlePassTier + tiersGained);
    const nextXp = nextTier >= BATTLE_PASS_MAX_TIER ? 0 : totalXp % BATTLE_PASS_XP_PER_TIER;
    const rewardState = await applyBattlePassTierRewards(
      tx,
      player,
      player.battlePassTier,
      nextTier,
      player.battlePassPremium ? "all" : "free",
    );

    await tx.update(playersTable).set({
      battlePassTier: nextTier,
      battlePassXp: nextXp,
      gems: player.gems + rewardState.gems,
      ownedItemIds: rewardState.ownedItemIds,
    }).where(eq(playersTable.id, playerId));
  });
}

export async function getBattlePassOverview(playerId: number) {
  const [player] = await db.select({
    battlePassTier: playersTable.battlePassTier,
    battlePassXp: playersTable.battlePassXp,
    battlePassPremium: playersTable.battlePassPremium,
  }).from(playersTable).where(eq(playersTable.id, playerId));
  if (!player) return null;

  const weekStartDate = getKyivWeek().weekStartDate;
  const [progressRows, itemRows] = await Promise.all([
    db.select().from(battlePassTaskProgressTable).where(and(
      eq(battlePassTaskProgressTable.playerId, playerId),
      eq(battlePassTaskProgressTable.weekStartDate, weekStartDate),
    )),
    db.select({ slug: storeItemsTable.slug, name: storeItemsTable.name }).from(storeItemsTable)
      .where(inArray(storeItemsTable.slug, REWARD_ITEM_SLUGS)),
  ]);
  const progressByTask = new Map(progressRows.map((row) => [row.taskKey, row.progress]));
  const namesBySlug = new Map(itemRows.map((row) => [row.slug, row.name]));

  return {
    currentTier: player.battlePassTier,
    currentXp: player.battlePassXp,
    xpPerTier: BATTLE_PASS_XP_PER_TIER,
    maxTier: BATTLE_PASS_MAX_TIER,
    premium: player.battlePassPremium,
    weekStartDate,
    tasks: BATTLE_PASS_TASKS.map((task) => ({
      key: task.key,
      target: task.target,
      progress: Math.min(progressByTask.get(task.key) ?? 0, task.target),
      rewardXp: task.rewardXp,
    })),
    tiers: Array.from({ length: BATTLE_PASS_MAX_TIER }, (_, index) => {
      const tier = index + 1;
      const freeReward = getTierReward(tier, false);
      const premiumReward = getTierReward(tier, true);
      return {
        tier,
        freeRewardGems: freeReward.gems,
        freeRewardItemName: freeReward.itemSlug ? namesBySlug.get(freeReward.itemSlug) ?? null : null,
        premiumRewardGems: premiumReward.gems,
        premiumRewardItemName: premiumReward.itemSlug ? namesBySlug.get(premiumReward.itemSlug) ?? null : null,
      };
    }),
  };
}
