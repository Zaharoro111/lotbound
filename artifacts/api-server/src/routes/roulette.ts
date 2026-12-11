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

const router: IRouter = Router();
const SPIN_COST_GEMS = 500;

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

function drawPrize(
  items: (typeof storeItemsTable.$inferSelect)[],
): (typeof storeItemsTable.$inferSelect) | undefined {
  if (!items.length) return undefined;
  return items[randomInt(items.length)];
}

async function spinRoulette(
  req: Request,
  res: Response,
  wheel: "cosmetic" | "avatar",
): Promise<void> {
  const player = await getActivePlayer(req, res);
  const parsed = wheel === "avatar"
    ? SpinAvatarRouletteBody.safeParse(req.body)
    : SpinCosmeticRouletteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const spinCost = wheel === "avatar" ? 300 : SPIN_COST_GEMS;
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
      const sameWheel = previousSpin.costGems === spinCost && (
        wheel === "avatar"
          ? prize.category === "avatar"
          : prize.category !== "avatar" && prize.isRoulettePrize
      );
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
      .where(wheel === "avatar"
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
        (wheel === "avatar" ? item.category === "avatar" : item.category !== "avatar") &&
        (!item.isVipExclusive || hasActiveVip(lockedPlayer)),
      );
    const prize = drawPrize(candidates);
    if (!prize) {
      return {
        ok: false as const,
        error: wheel === "avatar" ? "All avatar prizes are already owned" : "All roulette cosmetics are already owned",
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
  res.json(wheel === "avatar"
    ? SpinAvatarRouletteResponse.parse(payload)
    : SpinCosmeticRouletteResponse.parse(payload));
}

router.post("/store/roulette/spin", async (req, res): Promise<void> => {
  await spinRoulette(req, res, "cosmetic");
});

router.post("/store/avatar-roulette/spin", async (req, res): Promise<void> => {
  await spinRoulette(req, res, "avatar");
});

export default router;
