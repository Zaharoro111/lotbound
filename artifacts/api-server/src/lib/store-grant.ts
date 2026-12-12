import { eq } from "drizzle-orm";
import { db, donationOrdersTable, playersTable, type PlayerRow, type StoreItemRow } from "@workspace/db";
import { hasActiveVip } from "./session";
import { applyBattlePassTierRewards } from "./battle-pass";

export type Tx = Pick<typeof db, "select" | "update" | "insert">;

/**
 * Gives a player what a store item contains (gems, coins, VIP days, battle pass,
 * the cosmetic itself) and records the order. Used by gem purchases and by
 * monobank donations once the payment is confirmed. `player` must be locked FOR UPDATE.
 */
export async function grantStoreItem(
  tx: Tx,
  player: PlayerRow,
  item: StoreItemRow,
  payment: { method: string; amountUsd: number; amountGems: number },
  options: { recordOrder?: boolean } = {},
) {
  const newGemsBase = player.gems - payment.amountGems + item.gemsReward;
  const activatesBattlePass = item.category === "battle_pass" && !player.battlePassPremium;
  const premiumBacklog = activatesBattlePass
    ? await applyBattlePassTierRewards(tx, player, 1, player.battlePassTier, "premium")
    : null;
  const newGems = newGemsBase + (premiumBacklog?.gems ?? 0);
  const baseTime = hasActiveVip(player) && player.vipExpiresAt ? player.vipExpiresAt.getTime() : Date.now();
  const vipExpiresAt = item.vipDays > 0 ? new Date(baseTime + item.vipDays * 86400_000) : player.vipExpiresAt;
  const ownedItemIds = Array.from(new Set([
    ...(player.ownedItemIds ?? []),
    ...(premiumBacklog?.ownedItemIds ?? []),
    item.id,
  ]));

  const [updatedPlayer] = await tx
    .update(playersTable)
    .set({
      gems: newGems,
      coins: player.coins + item.coinsReward,
      isVip: item.vipDays > 0 || player.isVip,
      vipExpiresAt,
      battlePassPremium: player.battlePassPremium || item.category === "battle_pass",
      ownedItemIds,
    })
    .where(eq(playersTable.id, player.id))
    .returning();
  if (options.recordOrder === false) return { updatedPlayer: updatedPlayer!, order: null, activatesBattlePass };
  const [order] = await tx
    .insert(donationOrdersTable)
    .values({
      playerId: player.id,
      username: player.username,
      itemId: item.id,
      itemName: item.name,
      paymentMethod: payment.method,
      amountUsd: payment.amountUsd,
      amountGems: payment.amountGems,
      status: "completed",
    })
    .returning();
  return { updatedPlayer: updatedPlayer!, order: order!, activatesBattlePass };
}
