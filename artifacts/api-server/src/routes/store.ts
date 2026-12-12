import { isLeaderSlug } from "../lib/leaders";
import { Router, type IRouter } from "express";
import { asc, desc, eq } from "drizzle-orm";
import { db, storeItemsTable, donationOrdersTable, playersTable } from "@workspace/db";
import {
  ListStoreItemsResponse,
  PurchaseStoreItemBody,
  PurchaseStoreItemResponse,
  ListMyOrdersResponse,
} from "@workspace/api-zod";
import { getActivePlayer, hasActiveVip, serializePlayer } from "../lib/session";
import { applyBattlePassTierRewards } from "../lib/battle-pass";

const router: IRouter = Router();

function serializeStoreItem(row: typeof storeItemsTable.$inferSelect) {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category as
      | "vip"
      | "battle_pass"
      | "currency"
      | "token_skin"
      | "dice_skin"
      | "board_theme"
      | "avatar"
      | "avatar_frame"
      | "nickname_effect"
      | "avatar_effect"
      | "chat_pack"
      | "casual_boost",
    name: row.name,
    description: row.description,
    priceUsd: row.priceUsd,
    priceGems: row.priceGems,
    gemsReward: row.gemsReward,
    coinsReward: row.coinsReward,
    vipDays: row.vipDays,
    isActive: row.isActive,
    isPopular: row.isPopular,
    rarity: row.rarity as "common" | "rare" | "epic" | "legendary",
    isRoulettePrize: row.isRoulettePrize,
    isVipExclusive: row.isVipExclusive,
    badgeText: row.badgeText ?? null,
    balanceNote: row.balanceNote,
  };
}

function serializeOrder(row: typeof donationOrdersTable.$inferSelect) {
  return {
    id: row.id,
    playerId: row.playerId,
    username: row.username,
    itemId: row.itemId,
    itemName: row.itemName,
    paymentMethod: row.paymentMethod,
    amountUsd: row.amountUsd,
    amountGems: row.amountGems,
    status: row.status as "completed" | "refunded",
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/store/items", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const owned = new Set(player.ownedItemIds ?? []);
  // There are thousands of leader avatars: send only the ones this player owns
  // (the leader wheel shows the rest from /leaders/names-*.json).
  const items = (await db
    .select()
    .from(storeItemsTable)
    .orderBy(asc(storeItemsTable.id)))
    .filter((item) => !isLeaderSlug(item.slug) || owned.has(item.id));

  res.json(ListStoreItemsResponse.parse(items.map(serializeStoreItem)));
});

router.post("/store/purchase", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const parsed = PurchaseStoreItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // "card_demo" grants items without charging anyone. Keep it off for real players
  // until a payment provider confirms the charge; ENABLE_DEMO_PAYMENTS=1 turns it on for testing.
  if (parsed.data.paymentMethod !== "gems" && process.env.ENABLE_DEMO_PAYMENTS !== "1") {
    res.status(402).json({ error: "Card payments are not connected yet. Use gems instead." });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [lockedPlayer] = await tx.select().from(playersTable).where(eq(playersTable.id, player.id)).for("update");
    const [item] = await tx.select().from(storeItemsTable).where(eq(storeItemsTable.id, parsed.data.itemId));
    if (!item || !item.isActive) return { ok: false as const, error: "Store item not available", status: 404 };
    if (!lockedPlayer) return { ok: false as const, error: "Player not found", status: 404 };
    if (item.isVipExclusive && !hasActiveVip(lockedPlayer)) return { ok: false as const, error: "VIP membership is required", status: 403 };
    if (item.category === "avatar") {
      return { ok: false as const, error: "Avatar items are awarded only by the avatar roulette", status: 400 };
    }
    if (item.category === "battle_pass" && lockedPlayer.battlePassPremium) {
      return { ok: false as const, error: "Premium battle pass is already active", status: 409 };
    }

    const cosmeticCategories = ["token_skin", "dice_skin", "board_theme", "avatar", "avatar_frame", "nickname_effect", "avatar_effect"];
    if (parsed.data.paymentMethod === "gems" && cosmeticCategories.includes(item.category) && lockedPlayer.ownedItemIds.includes(item.id)) {
      return { ok: false as const, error: "You already own this cosmetic", status: 409 };
    }

    let amountUsd = 0;
    let amountGems = 0;
    let newGems = lockedPlayer.gems;
    if (parsed.data.paymentMethod === "gems") {
      if (item.priceGems <= 0) return { ok: false as const, error: "This item can only be purchased with card", status: 400 };
      if (lockedPlayer.gems < item.priceGems) return { ok: false as const, error: "Not enough gems", status: 400 };
      amountGems = item.priceGems;
      newGems -= item.priceGems;
    } else {
      amountUsd = item.priceUsd;
    }

    newGems += item.gemsReward;
    const activatesBattlePass = item.category === "battle_pass" && !lockedPlayer.battlePassPremium;
    const premiumBacklog = activatesBattlePass
      ? await applyBattlePassTierRewards(tx, lockedPlayer, 1, lockedPlayer.battlePassTier, "premium")
      : null;
    if (premiumBacklog) newGems += premiumBacklog.gems;
    const baseTime = hasActiveVip(lockedPlayer) && lockedPlayer.vipExpiresAt
      ? lockedPlayer.vipExpiresAt.getTime()
      : Date.now();
    const vipExpiresAt = item.vipDays > 0
      ? new Date(baseTime + item.vipDays * 86400_000)
      : lockedPlayer.vipExpiresAt;
    const ownedItemIds = Array.from(new Set([
      ...(lockedPlayer.ownedItemIds ?? []),
      ...(premiumBacklog?.ownedItemIds ?? []),
      item.id,
    ]));

    const [updatedPlayer] = await tx
      .update(playersTable)
      .set({
        gems: newGems,
        coins: lockedPlayer.coins + item.coinsReward,
        isVip: item.vipDays > 0 || lockedPlayer.isVip,
        vipExpiresAt,
        battlePassPremium: lockedPlayer.battlePassPremium || item.category === "battle_pass",
        ownedItemIds,
      })
      .where(eq(playersTable.id, lockedPlayer.id))
      .returning();
    const [order] = await tx
      .insert(donationOrdersTable)
      .values({
        playerId: lockedPlayer.id,
        username: lockedPlayer.username,
        itemId: item.id,
        itemName: item.name,
        paymentMethod: parsed.data.paymentMethod,
        amountUsd,
        amountGems,
        status: "completed",
      })
      .returning();
    return { ok: true as const, updatedPlayer, order, activatesBattlePass };
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(PurchaseStoreItemResponse.parse({
    order: serializeOrder(result.order),
    player: serializePlayer(result.updatedPlayer),
  }));
});

router.get("/store/orders", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const orders = await db
    .select()
    .from(donationOrdersTable)
    .where(eq(donationOrdersTable.playerId, player.id))
    .orderBy(desc(donationOrdersTable.createdAt));

  res.json(ListMyOrdersResponse.parse(orders.map(serializeOrder)));
});

export default router;
