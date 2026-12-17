import { randomInt } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  db,
  playersTable,
  rouletteSpinsTable,
  storeItemsTable,
} from "@workspace/db";
import {
  SpinAvatarRouletteBody,
  SpinAvatarRouletteResponse,
  SpinCosmeticRouletteBody,
  SpinCosmeticRouletteResponse,
} from "@workspace/api-zod";
import { hasActiveVip, getActivePlayer, serializePlayer } from "../lib/session";
import { isLeaderSlug } from "../lib/leaders";
import { isFootballSlug } from "../lib/footballers";

const router: IRouter = Router();
const SPIN_COST_GEMS = 500;
/** "Pocket Summit" (leader photos) costs more than the other avatar wheel. */
const LEADER_SPIN_COST = 700;
/** The football wheel (footballer jerseys). */
const FOOTBALL_SPIN_COST = 400;

type Wheel = "cosmetic" | "avatar" | "leader" | "football";

function serializePrize(row: typeof storeItemsTable.$inferSelect) {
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

/** Which wheel can give an item: leaders have their own wheel so they do not crowd out the other avatars. */
function wheelOf(item: Pick<typeof storeItemsTable.$inferSelect, "category" | "slug">): Wheel | "shop" {
  if (item.category !== "avatar") return "cosmetic";
  // Shop avatars are bought for gems, never won.
  if (item.slug.startsWith("avatar_premium_")) return "shop";
  if (isFootballSlug(item.slug)) return "football";
  return isLeaderSlug(item.slug) ? "leader" : "avatar";
}

function drawPrize(
  items: (typeof storeItemsTable.$inferSelect)[],
): (typeof storeItemsTable.$inferSelect) | undefined {
  if (!items.length) return undefined;
  return items[randomInt(items.length)];
}

async function spinRoulette(
  req: Request,
  res: Response,
  wheel: Wheel,
): Promise<void> {
  const player = await getActivePlayer(req, res);
  const parsed = wheel !== "cosmetic"
    ? SpinAvatarRouletteBody.safeParse(req.body)
    : SpinCosmeticRouletteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const spinCost = wheel === "cosmetic" ? SPIN_COST_GEMS : wheel === "leader" ? LEADER_SPIN_COST : wheel === "football" ? FOOTBALL_SPIN_COST : 300;
  const result = await db.transaction(async (tx) => {
    const [lockedPlayer] = await tx.select().from(playersTable).where(eq(playersTable.id, player.id)).for("update");
    if (!lockedPlayer) return { ok: false as const, error: "Player not found", status: 404 };

    const [previousSpin] = await tx
      .select()
      .from(rouletteSpinsTable)
      .where(and(
        eq(rouletteSpinsTable.playerId, player.id),
        eq(rouletteSpinsTable.requestId, parsed.data.requestId),
      ));
    if (previousSpin) {
      const [prize] = await tx.select().from(storeItemsTable).where(eq(storeItemsTable.id, previousSpin.itemId));
      if (!prize) return { ok: false as const, error: "Roulette prize is no longer available", status: 409 };
      const sameWheel = previousSpin.costGems === spinCost && wheelOf(prize) === wheel;
      if (!sameWheel) {
        return { ok: false as const, error: "Request id was already used for another roulette", status: 409 };
      }
      return { ok: true as const, prize, player: lockedPlayer, repeated: true as const };
    }

    if (lockedPlayer.gems < spinCost) {
      return { ok: false as const, error: "Not enough gems for a spin", status: 400 };
    }

    const ownedIds = new Set(lockedPlayer.ownedItemIds ?? []);
    const candidates = (await tx
      .select()
      .from(storeItemsTable)
      .where(wheel !== "cosmetic"
        ? and(
            eq(storeItemsTable.isActive, true),
            eq(storeItemsTable.category, "avatar"),
          )
        : and(
            eq(storeItemsTable.isActive, true),
            eq(storeItemsTable.isRoulettePrize, true),
          )))
      .filter((item) =>
        !ownedIds.has(item.id) &&
        wheelOf(item) === wheel &&
        (!item.isVipExclusive || hasActiveVip(lockedPlayer)),
      );
    const prize = drawPrize(candidates);
    if (!prize) {
      return {
        ok: false as const,
        error: wheel === "leader" ? "All leader avatars are already owned" : wheel === "football" ? "All footballers are already owned" : wheel === "avatar" ? "All avatar prizes are already owned" : "All roulette cosmetics are already owned",
        status: 409,
      };
    }

    const [updatedPlayer] = await tx
      .update(playersTable)
      .set({
        gems: lockedPlayer.gems - spinCost,
        ownedItemIds: [...(lockedPlayer.ownedItemIds ?? []), prize.id],
      })
      .where(eq(playersTable.id, lockedPlayer.id))
      .returning();
    await tx.insert(rouletteSpinsTable).values({
      playerId: lockedPlayer.id,
      requestId: parsed.data.requestId,
      itemId: prize.id,
      costGems: spinCost,
    });
    return { ok: true as const, prize, player: updatedPlayer, repeated: false as const };
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  const payload = {
    prize: serializePrize(result.prize),
    player: serializePlayer(result.player),
    repeated: result.repeated,
  };
  res.json(wheel !== "cosmetic"
    ? SpinAvatarRouletteResponse.parse(payload)
    : SpinCosmeticRouletteResponse.parse(payload));
}

router.post("/store/roulette/spin", async (req, res): Promise<void> => {
  await spinRoulette(req, res, "cosmetic");
});

router.post("/store/avatar-roulette/spin", async (req, res): Promise<void> => {
  await spinRoulette(req, res, "avatar");
});

router.post("/store/leader-roulette/spin", async (req, res): Promise<void> => {
  await spinRoulette(req, res, "leader");
});

router.post("/store/football-roulette/spin", async (req, res): Promise<void> => {
  await spinRoulette(req, res, "football");
});

export default router;
