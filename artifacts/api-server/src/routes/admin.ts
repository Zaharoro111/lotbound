import { Router, type IRouter } from "express";
import { desc, eq, ilike } from "drizzle-orm";
import {
  db,
  playersTable,
  roomsTable,
  roomChatMessagesTable,
  storeItemsTable,
  donationOrdersTable,
  moderationLogsTable,
} from "@workspace/db";
import {
  GetAdminSummaryResponse,
  ListAdminPlayersQueryParams,
  ListAdminPlayersResponse,
  ModeratePlayerParams,
  ModeratePlayerBody,
  ModeratePlayerResponse,
  ForceCloseRoomParams,
  ForceCloseRoomResponse,
  DeleteChatMessageParams,
  DeleteChatMessageResponse,
  CreateStoreItemBody,
  CreateStoreItemResponse,
  UpdateStoreItemParams,
  UpdateStoreItemBody,
  UpdateStoreItemResponse,
  ListAuditLogsResponse,
} from "@workspace/api-zod";
import { getActivePlayer, serializePlayer } from "../lib/session";
import { notifyRoomChanged } from "../lib/room-events";

const router: IRouter = Router();

async function requireModerator(req: Parameters<typeof getActivePlayer>[0], res: Parameters<typeof getActivePlayer>[1]) {
  const actor = await getActivePlayer(req, res);
  if (actor.role !== "admin" && actor.role !== "moderator") {
    res?.status(403).json({ error: "Moderator or Admin privileges required" });
    return null;
  }
  return actor;
}

router.get("/admin/summary", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const [allPlayers, allRooms, allOrders] = await Promise.all([
    db.select().from(playersTable),
    db.select().from(roomsTable),
    db.select().from(donationOrdersTable).orderBy(desc(donationOrdersTable.createdAt)),
  ]);

  const totalDonationRevenueUsd = Number(
    allOrders.reduce((sum, o) => sum + o.amountUsd, 0).toFixed(2),
  );

  res.json(
    GetAdminSummaryResponse.parse({
      totalPlayers: allPlayers.length,
      activeRooms: allRooms.filter((r) => r.status !== "finished").length,
      totalDonationRevenueUsd,
      vipPlayersCount: allPlayers.filter((p) => p.isVip).length,
      bannedPlayersCount: allPlayers.filter((p) => p.isBanned).length,
      mutedPlayersCount: allPlayers.filter((p) => p.isMuted).length,
      recentOrders: allOrders.slice(0, 15).map((o) => ({
        id: o.id,
        playerId: o.playerId ?? 0,
        username: o.username,
        itemId: o.itemId,
        itemName: o.itemName,
        paymentMethod: o.paymentMethod,
        amountUsd: o.amountUsd,
        amountGems: o.amountGems,
        status: o.status as "completed" | "refunded",
        createdAt: o.createdAt.toISOString(),
      })),
    }),
  );
});

router.get("/admin/players", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const query = ListAdminPlayersQueryParams.safeParse(req.query);
  const search = query.success ? query.data.search?.trim() : undefined;

  const players = search
    ? await db
        .select()
        .from(playersTable)
        .where(ilike(playersTable.username, `%${search}%`))
        .orderBy(desc(playersTable.rating))
    : await db.select().from(playersTable).orderBy(desc(playersTable.rating));

  res.json(ListAdminPlayersResponse.parse(players.map(serializePlayer)));
});

router.patch("/admin/players/:playerId", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const params = ModeratePlayerParams.safeParse(req.params);
  const body = ModeratePlayerBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid moderation payload" });
    return;
  }

  const [target] = await db
    .select()
    .from(playersTable)
    .where(eq(playersTable.id, params.data.playerId));

  if (!target) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  const data = body.data;
  const updates: Partial<typeof playersTable.$inferInsert> = {};
  const changes: string[] = [];

  if (data.role !== undefined && actor.role === "admin") {
    updates.role = data.role;
    changes.push(`role=${data.role}`);
  }
  if (data.isBanned !== undefined) {
    updates.isBanned = data.isBanned;
    updates.banReason = data.isBanned ? (data.banReason ?? data.reason) : null;
    changes.push(data.isBanned ? "banned" : "unbanned");
  }
  if (data.isMuted !== undefined) {
    updates.isMuted = data.isMuted;
    changes.push(data.isMuted ? "muted" : "unmuted");
  }
  if (data.adjustCoins !== undefined && data.adjustCoins !== 0) {
    updates.coins = Math.max(0, target.coins + data.adjustCoins);
    changes.push(`coins${data.adjustCoins > 0 ? "+" : ""}${data.adjustCoins}`);
  }
  if (data.adjustGems !== undefined && data.adjustGems !== 0) {
    updates.gems = Math.max(0, target.gems + data.adjustGems);
    changes.push(`gems${data.adjustGems > 0 ? "+" : ""}${data.adjustGems}`);
  }
  if (data.grantVipDays !== undefined && data.grantVipDays > 0) {
    updates.isVip = true;
    const base =
      target.vipExpiresAt && target.vipExpiresAt.getTime() > Date.now()
        ? target.vipExpiresAt.getTime()
        : Date.now();
    updates.vipExpiresAt = new Date(base + data.grantVipDays * 86400_000);
    changes.push(`vip+${data.grantVipDays}d`);
  }

  const [updated] =
    Object.keys(updates).length > 0
      ? await db
          .update(playersTable)
          .set(updates)
          .where(eq(playersTable.id, target.id))
          .returning()
      : [target];

  await db.insert(moderationLogsTable).values({
    actorUsername: actor.username,
    actorRole: actor.role,
    action: "moderate_player",
    targetType: "player",
    targetId: `${target.username} (#${target.id})`,
    details: `${changes.join(", ") || "reviewed"} — ${data.reason}`,
  });

  res.json(ModeratePlayerResponse.parse(serializePlayer(updated)));
});

router.delete("/admin/rooms/:roomId", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const params = ForceCloseRoomParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db
    .select()
    .from(roomsTable)
    .where(eq(roomsTable.id, params.data.roomId));

  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  state.turnPhase = "finished";

  await db
    .update(roomsTable)
    .set({ status: "finished", stateJson: state, finishedAt: new Date() })
    .where(eq(roomsTable.id, room.id));
  notifyRoomChanged(room.id);

  await db.insert(moderationLogsTable).values({
    actorUsername: actor.username,
    actorRole: actor.role,
    action: "force_close_room",
    targetType: "room",
    targetId: `${room.name} (#${room.id})`,
    details: "Кімнату примусово завершено модератором",
  });

  res.json(ForceCloseRoomResponse.parse({ success: true, message: "Room closed" }));
});

router.delete("/admin/chat/:messageId", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const params = DeleteChatMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [msg] = await db
    .update(roomChatMessagesTable)
    .set({ isDeleted: true })
    .where(eq(roomChatMessagesTable.id, params.data.messageId))
    .returning();

  if (!msg) {
    res.status(404).json({ error: "Chat message not found" });
    return;
  }
  notifyRoomChanged(msg.roomId);

  await db.insert(moderationLogsTable).values({
    actorUsername: actor.username,
    actorRole: actor.role,
    action: "delete_chat_message",
    targetType: "chat",
    targetId: `#${msg.id} (${msg.username})`,
    details: "Повідомлення у чаті приховано модератором",
  });

  res.json(DeleteChatMessageResponse.parse({ success: true, message: "Message hidden" }));
});

router.post("/admin/store/items", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const body = CreateStoreItemBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [created] = await db
    .insert(storeItemsTable)
    .values({
      slug: body.data.slug,
      category: body.data.category,
      name: body.data.name,
      description: body.data.description,
      priceUsd: body.data.priceUsd,
      priceGems: body.data.priceGems,
      gemsReward: body.data.gemsReward ?? 0,
      coinsReward: body.data.coinsReward ?? 0,
      vipDays: body.data.vipDays ?? 0,
      isPopular: body.data.isPopular ?? false,
      badgeText: body.data.badgeText ?? null,
      balanceNote: body.data.balanceNote,
    })
    .returning();

  await db.insert(moderationLogsTable).values({
    actorUsername: actor.username,
    actorRole: actor.role,
    action: "create_store_item",
    targetType: "store_item",
    targetId: `${created.name} (#${created.id})`,
    details: `Додано товар: $${created.priceUsd} / ${created.priceGems} gems`,
  });

  res.status(201).json(
    CreateStoreItemResponse.parse({
      ...created,
      category: created.category as
        | "vip"
        | "battle_pass"
        | "currency"
        | "token_skin"
        | "dice_skin"
        | "board_theme"
        | "avatar"
        | "avatar_frame"
        | "chat_pack"
        | "casual_boost",
      badgeText: created.badgeText ?? null,
    }),
  );
});

router.patch("/admin/store/items/:itemId", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const params = UpdateStoreItemParams.safeParse(req.params);
  const body = UpdateStoreItemBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid store update" });
    return;
  }

  const [updated] = await db
    .update(storeItemsTable)
    .set(body.data)
    .where(eq(storeItemsTable.id, params.data.itemId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Store item not found" });
    return;
  }

  await db.insert(moderationLogsTable).values({
    actorUsername: actor.username,
    actorRole: actor.role,
    action: "update_store_item",
    targetType: "store_item",
    targetId: `${updated.name} (#${updated.id})`,
    details: `Оновлено товар (активний: ${updated.isActive}, ціна: $${updated.priceUsd})`,
  });

  res.json(
    UpdateStoreItemResponse.parse({
      ...updated,
      category: updated.category as
        | "vip"
        | "battle_pass"
        | "currency"
        | "token_skin"
        | "dice_skin"
        | "board_theme"
        | "avatar"
        | "avatar_frame"
        | "chat_pack"
        | "casual_boost",
      badgeText: updated.badgeText ?? null,
    }),
  );
});

router.get("/admin/audit-logs", async (req, res): Promise<void> => {
  const actor = await requireModerator(req, res);
  if (!actor) return;

  const logs = await db
    .select()
    .from(moderationLogsTable)
    .orderBy(desc(moderationLogsTable.createdAt))
    .limit(50);

  res.json(
    ListAuditLogsResponse.parse(
      logs.map((l) => ({
        id: l.id,
        actorUsername: l.actorUsername,
        actorRole: l.actorRole as "player" | "moderator" | "admin",
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId,
        details: l.details,
        createdAt: l.createdAt.toISOString(),
      })),
    ),
  );
});

export default router;
