import { Router, type IRouter } from "express";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, playerPacksTable, playersTable, storeItemsTable } from "@workspace/db";
import { getActivePlayer, serializePlayer } from "../lib/session";
import { grantStoreItem } from "../lib/store-grant";

/** Packs bought with a donation wait here until the player opens them. */
const router: IRouter = Router();

router.get("/inventory/packs", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const rows = await db
    .select({ pack: playerPacksTable, item: storeItemsTable })
    .from(playerPacksTable)
    .innerJoin(storeItemsTable, eq(storeItemsTable.id, playerPacksTable.itemId))
    .where(and(eq(playerPacksTable.playerId, player.id), isNull(playerPacksTable.openedAt)))
    .orderBy(asc(playerPacksTable.createdAt));
  res.json(rows.map(({ pack, item }) => ({
    id: pack.id,
    itemId: item.id,
    itemName: pack.itemName,
    slug: item.slug,
    category: item.category,
    rarity: item.rarity,
    gemsReward: item.gemsReward,
    coinsReward: item.coinsReward,
    vipDays: item.vipDays,
    createdAt: pack.createdAt.toISOString(),
  })));
});

router.post("/inventory/packs/:id/open", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const id = Number(req.params["id"]);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Bad pack id" });
    return;
  }
  const result = await db.transaction(async (tx) => {
    const [pack] = await tx.select().from(playerPacksTable)
      .where(and(eq(playerPacksTable.id, id), eq(playerPacksTable.playerId, player.id), isNull(playerPacksTable.openedAt)))
      .for("update");
    if (!pack) return null;
    const [locked] = await tx.select().from(playersTable).where(eq(playersTable.id, player.id)).for("update");
    const [item] = await tx.select().from(storeItemsTable).where(eq(storeItemsTable.id, pack.itemId));
    if (!locked || !item) return null;
    const { updatedPlayer, activatesBattlePass } = await grantStoreItem(tx, locked, item, { method: "pack", amountUsd: 0, amountGems: 0 }, { recordOrder: false });
    await tx.update(playerPacksTable).set({ openedAt: new Date() }).where(eq(playerPacksTable.id, pack.id));
    return {
      player: serializePlayer(updatedPlayer),
      contents: {
        itemName: pack.itemName,
        slug: item.slug,
        category: item.category,
        gems: item.gemsReward,
        coins: item.coinsReward,
        vipDays: item.vipDays,
        battlePass: activatesBattlePass,
      },
    };
  });
  if (!result) {
    res.status(404).json({ error: "Pack not found or already opened" });
    return;
  }
  res.json(result);
});

export default router;
