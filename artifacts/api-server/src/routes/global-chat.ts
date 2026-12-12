import { Router, type IRouter } from "express";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db, globalChatMessagesTable, moderationLogsTable, storeItemsTable, type GlobalChatMessageRow, type PlayerRow } from "@workspace/db";
import { STICKER_PACKS, stickerPackOf } from "../lib/stickers";
import { getActivePlayer, hasActiveVip } from "../lib/session";
import { chatFingerprint, cleanChatMessage } from "../lib/chat-filter";

/**
 * Site-wide chat. Players wait 10 seconds between messages; admins and
 * moderators have no pause, may post links and may delete messages.
 * Swear words are masked and spam is refused (lib/chat-filter.ts).
 */
const router: IRouter = Router();

export const CHAT_COOLDOWN_MS = 10_000;
const DUPLICATE_WINDOW_MS = 2 * 60_000;
const PAGE = 60;

const isStaff = (role: string) => role === "admin" || role === "moderator";

/** Every pack with whether this player may use it (free, bought, or staff). */
async function stickerPacksFor(player: PlayerRow) {
  const slugs = STICKER_PACKS.map((p) => p.storeSlug).filter((s): s is string => !!s);
  const items = await db.select({ id: storeItemsTable.id, slug: storeItemsTable.slug }).from(storeItemsTable).where(inArray(storeItemsTable.slug, slugs));
  const owned = new Set(player.ownedItemIds ?? []);
  return STICKER_PACKS.map((p) => {
    const item = p.storeSlug ? items.find((i) => i.slug === p.storeSlug) : null;
    return {
      id: p.id,
      stickers: p.stickers,
      storeItemId: item?.id ?? null,
      owned: !p.storeSlug || isStaff(player.role) || (!!item && owned.has(item.id)),
    };
  });
}

function serialize(m: GlobalChatMessageRow) {
  return {
    id: m.id,
    playerId: m.playerId,
    username: m.username,
    role: m.role,
    isVip: m.isVip,
    avatar: m.avatar,
    text: m.isDeleted ? "" : m.text,
    sticker: m.isDeleted ? null : m.sticker,
    isDeleted: m.isDeleted,
    createdAt: m.createdAt.toISOString(),
  };
}

/** Latest messages, or only those after `after` (the client polls with the last id it has). */
router.get("/chat", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const after = Number(req.query["after"]);
  const rows = Number.isInteger(after) && after > 0
    ? await db.select().from(globalChatMessagesTable).where(gt(globalChatMessagesTable.id, after)).orderBy(desc(globalChatMessagesTable.id)).limit(PAGE)
    : await db.select().from(globalChatMessagesTable).orderBy(desc(globalChatMessagesTable.id)).limit(PAGE);
  const [last] = await db
    .select({ createdAt: globalChatMessagesTable.createdAt })
    .from(globalChatMessagesTable)
    .where(eq(globalChatMessagesTable.playerId, player.id))
    .orderBy(desc(globalChatMessagesTable.id))
    .limit(1);
  const waitMs = isStaff(player.role) || !last ? 0 : Math.max(0, CHAT_COOLDOWN_MS - (Date.now() - last.createdAt.getTime()));
  res.json({
    messages: rows.reverse().map(serialize),
    cooldownSec: isStaff(player.role) ? 0 : CHAT_COOLDOWN_MS / 1000,
    waitSec: Math.ceil(waitMs / 1000),
    canPost: !player.isMuted && !player.isBanned,
    isStaff: isStaff(player.role),
    stickerPacks: await stickerPacksFor(player),
  });
});

router.post("/chat", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (player.isBanned) { res.status(403).json({ error: "Your account is banned", code: "banned" }); return; }
  if (player.isMuted) { res.status(403).json({ error: "You are muted by a moderator", code: "muted" }); return; }
  const staff = isStaff(player.role);
  const stickerId = typeof req.body?.sticker === "string" ? req.body.sticker : null;
  let check: ReturnType<typeof cleanChatMessage>;
  if (stickerId) {
    const pack = stickerPackOf(stickerId);
    const packs = await stickerPacksFor(player);
    if (!pack || !packs.find((p) => p.id === pack.id)?.owned) {
      res.status(403).json({ error: "Buy this sticker pack in the store first", code: "sticker_locked" });
      return;
    }
    check = { ok: true, text: "", masked: false };
  } else {
    const raw = typeof req.body?.text === "string" ? req.body.text : "";
    check = cleanChatMessage(raw, { allowLinks: staff });
  }
  if (!check.ok) {
    const errors = { empty: "Message is empty", too_long: "Message is longer than 300 characters", link: "Links are not allowed in the chat" };
    res.status(400).json({ error: errors[check.reason], code: check.reason });
    return;
  }

  const result = await db.transaction(async (tx) => {
    // One message at a time per player, so two quick clicks cannot both pass the pause.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(4242, ${player.id})`);
    const [last] = await tx
      .select()
      .from(globalChatMessagesTable)
      .where(eq(globalChatMessagesTable.playerId, player.id))
      .orderBy(desc(globalChatMessagesTable.id))
      .limit(1);
    if (!staff && last) {
      const since = Date.now() - last.createdAt.getTime();
      if (since < CHAT_COOLDOWN_MS) return { status: 429, code: "cooldown", waitSec: Math.ceil((CHAT_COOLDOWN_MS - since) / 1000) } as const;
      if (!stickerId && since < DUPLICATE_WINDOW_MS && (chatFingerprint(check.text) ? chatFingerprint(last.text) === chatFingerprint(check.text) : last.text === check.text)) return { status: 400, code: "duplicate" } as const;
    }
    const [row] = await tx
      .insert(globalChatMessagesTable)
      .values({
        playerId: player.id,
        username: player.username,
        role: player.role,
        isVip: hasActiveVip(player),
        avatar: player.equippedAvatar,
        text: check.text,
        sticker: stickerId,
      })
      .returning();
    return { status: 201, row: row! } as const;
  });

  if (result.status === 429) {
    res.status(429).json({ error: `Wait ${result.waitSec} s before the next message`, code: "cooldown", waitSec: result.waitSec });
    return;
  }
  if (result.status === 400) {
    res.status(400).json({ error: "You already sent this message", code: "duplicate" });
    return;
  }
  res.status(201).json({ message: serialize(result.row), masked: check.masked, waitSec: staff ? 0 : CHAT_COOLDOWN_MS / 1000 });
});

router.delete("/chat/:id", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (!isStaff(player.role)) { res.status(403).json({ error: "Moderator or Admin privileges required" }); return; }
  const id = Number(req.params["id"]);
  const [row] = Number.isInteger(id) && id > 0
    ? await db.update(globalChatMessagesTable).set({ isDeleted: true }).where(and(eq(globalChatMessagesTable.id, id), eq(globalChatMessagesTable.isDeleted, false))).returning()
    : [];
  if (!row) { res.status(404).json({ error: "Message not found" }); return; }
  await db.insert(moderationLogsTable).values({
    actorUsername: player.username,
    actorRole: player.role,
    action: "delete_global_chat",
    targetType: "player",
    targetId: `${row.username} (#${row.playerId ?? "—"})`,
    details: row.text.slice(0, 200),
  });
  res.json({ success: true });
});

/** Admin: wipe the whole global chat (asked for in the admin panel, with a confirmation). */
router.delete("/admin/chat", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (player.role !== "admin") { res.status(403).json({ error: "Admin privileges required" }); return; }
  const removed = await db.delete(globalChatMessagesTable).returning({ id: globalChatMessagesTable.id });
  await db.insert(moderationLogsTable).values({
    actorUsername: player.username,
    actorRole: player.role,
    action: "clear_global_chat",
    targetType: "site",
    targetId: "global_chat",
    details: `Видалено повідомлень: ${removed.length}`,
  });
  res.json({ deleted: removed.length });
});

/** Admin: how many messages the chat holds. */
router.get("/admin/chat", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (player.role !== "admin") { res.status(403).json({ error: "Admin privileges required" }); return; }
  const [row] = await db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(globalChatMessagesTable);
  res.json({ count: row?.n ?? 0 });
});

export default router;
