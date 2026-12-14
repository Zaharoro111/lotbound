import { Router, type IRouter, type Request, type Response } from "express";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import {
  db,
  playersTable,
  roomsTable,
  roomChatMessagesTable,
  donationOrdersTable,
  moderationLogsTable,
  clansTable,
  clanMembershipsTable,
  siteSettingsTable,
  playerVisitsTable,
  type PlayerRow,
} from "@workspace/db";
import { liveLobbyStats, normalizeLobbyStats, readLobbyStats, saveLobbyStats } from "../lib/lobby-stats";
import { getActivePlayer, hasActiveVip } from "../lib/session";
import { notifyRoomChanged } from "../lib/room-events";
import { removePlayerFromRoom, renamePlayerInRooms } from "./rooms";

/**
 * Extra admin tools: player directory with "last seen", player details,
 * rename, stats reset, removal from a room, profile deletion, clean-up of
 * inactive guests, and the lobby announcement.
 *
 * Moderators may look, rename and remove players from rooms; deleting
 * profiles, resetting stats and the announcement are for admins only.
 */
const router: IRouter = Router();

export type Staff = PlayerRow & { role: "admin" | "moderator" };

export async function requireStaff(req: Request, res: Response, adminOnly = false): Promise<Staff | null> {
  const actor = await getActivePlayer(req, res);
  const allowed = adminOnly ? actor.role === "admin" : actor.role === "admin" || actor.role === "moderator";
  if (!allowed) {
    res.status(403).json({ error: adminOnly ? "Admin privileges required" : "Moderator or Admin privileges required" });
    return null;
  }
  return actor as Staff;
}

export function readReason(body: unknown): string | null {
  const reason = typeof (body as { reason?: unknown })?.reason === "string" ? (body as { reason: string }).reason.trim() : "";
  return reason.length >= 2 && reason.length <= 300 ? reason : null;
}

export function playerIdParam(req: Request): number | null {
  const id = Number(req.params["playerId"]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function audit(actor: Staff, action: string, targetType: string, targetId: string, details: string) {
  await db.insert(moderationLogsTable).values({
    actorUsername: actor.username,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    details,
  });
}

export const playerLabel = (p: Pick<PlayerRow, "id" | "username">) => `${p.username} (#${p.id})`;

/** Unfinished rooms the player sits in (as a real player, not a bot). */
async function activeRoomsOf(playerId: number) {
  const rooms = await db.select().from(roomsTable).where(ne(roomsTable.status, "finished"));
  return rooms.filter((room) => room.stateJson.players.some((p) => p.playerId === playerId));
}

// ---------------------------------------------------------------- directory

const FILTERS = ["all", "online", "banned", "muted", "vip", "staff", "inactive"] as const;
const SORTS = ["last_seen", "rating", "created", "games", "name"] as const;

router.get("/admin/directory", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;

  const search = typeof req.query["search"] === "string" ? req.query["search"].trim().slice(0, 40) : "";
  const filter = FILTERS.find((f) => f === req.query["filter"]) ?? "all";
  const sort = SORTS.find((s) => s === req.query["sort"]) ?? "last_seen";
  const inactiveDays = Math.min(365, Math.max(1, Number(req.query["days"]) || 30));

  const seen = sql`coalesce(${playersTable.lastSeenAt}, ${playersTable.createdAt})`;
  const where: SQL[] = [];
  if (search) where.push(ilike(playersTable.username, `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`));
  if (filter === "online") where.push(sql`${playersTable.lastSeenAt} > now() - interval '10 minutes'`);
  if (filter === "banned") where.push(eq(playersTable.isBanned, true));
  if (filter === "muted") where.push(eq(playersTable.isMuted, true));
  if (filter === "vip") where.push(and(eq(playersTable.isVip, true), or(sql`${playersTable.vipExpiresAt} is null`, sql`${playersTable.vipExpiresAt} > now()`))!);
  if (filter === "staff") where.push(ne(playersTable.role, "player"));
  if (filter === "inactive") where.push(sql`${seen} < now() - make_interval(days => ${inactiveDays})`);

  const order = {
    last_seen: [desc(seen)],
    rating: [desc(playersTable.rating)],
    created: [desc(playersTable.createdAt)],
    games: [desc(playersTable.gamesPlayed)],
    name: [asc(playersTable.username)],
  }[sort];

  const [rows, [{ total }], activeRooms] = await Promise.all([
    db
      .select()
      .from(playersTable)
      .where(where.length ? and(...where) : undefined)
      .orderBy(...order, asc(playersTable.id))
      .limit(300),
    db.select({ total: sql<number>`count(*)::int` }).from(playersTable).where(where.length ? and(...where) : undefined),
    db.select({ stateJson: roomsTable.stateJson }).from(roomsTable).where(ne(roomsTable.status, "finished")),
  ]);

  const inRoom = new Map<number, number>();
  for (const room of activeRooms) {
    for (const p of room.stateJson.players) {
      if (p.playerId) inRoom.set(p.playerId, (inRoom.get(p.playerId) ?? 0) + 1);
    }
  }

  res.json({
    total,
    players: rows.map((p) => ({
      id: p.id,
      username: p.username,
      role: p.role,
      rating: p.rating,
      wins: p.wins,
      gamesPlayed: p.gamesPlayed,
      coins: p.coins,
      gems: p.gems,
      isVip: hasActiveVip(p),
      isBanned: p.isBanned,
      isMuted: p.isMuted,
      banReason: p.banReason,
      equippedAvatar: p.equippedAvatar,
      equippedAvatarFrame: p.equippedAvatarFrame,
      equippedAvatarEffect: p.equippedAvatarEffect,
      createdAt: p.createdAt.toISOString(),
      lastSeenAt: p.lastSeenAt ? p.lastSeenAt.toISOString() : null,
      activeRooms: inRoom.get(p.id) ?? 0,
    })),
  });
});

// ---------------------------------------------------------------- details

router.get("/admin/players/:playerId/details", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = playerIdParam(req);
  if (!id) {
    res.status(400).json({ error: "Invalid player id" });
    return;
  }
  const [player] = await db.select().from(playersTable).where(eq(playersTable.id, id));
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  const label = playerLabel(player);
  const [rooms, clanRows, [orders], logs, visits] = await Promise.all([
    activeRoomsOf(id),
    db
      .select({ name: clansTable.name, tag: clansTable.tag, role: clanMembershipsTable.role })
      .from(clanMembershipsTable)
      .innerJoin(clansTable, eq(clansTable.id, clanMembershipsTable.clanId))
      .where(eq(clanMembershipsTable.playerId, id)),
    db
      .select({ count: sql<number>`count(*)::int`, totalUsd: sql<number>`coalesce(sum(${donationOrdersTable.amountUsd}), 0)::float` })
      .from(donationOrdersTable)
      .where(eq(donationOrdersTable.playerId, id)),
    db
      .select()
      .from(moderationLogsTable)
      .where(and(eq(moderationLogsTable.targetType, "player"), sql`${moderationLogsTable.targetId} like ${`%(#${id})`}`))
      .orderBy(desc(moderationLogsTable.createdAt))
      .limit(15),
    db
      .select()
      .from(playerVisitsTable)
      .where(eq(playerVisitsTable.playerId, id))
      .orderBy(desc(playerVisitsTable.createdAt))
      .limit(5),
  ]);

  res.json({
    id: player.id,
    username: player.username,
    role: player.role,
    createdAt: player.createdAt.toISOString(),
    lastSeenAt: player.lastSeenAt ? player.lastSeenAt.toISOString() : null,
    rating: player.rating,
    wins: player.wins,
    gamesPlayed: player.gamesPlayed,
    level: player.level,
    coins: player.coins,
    gems: player.gems,
    isVip: hasActiveVip(player),
    vipExpiresAt: player.vipExpiresAt ? player.vipExpiresAt.toISOString() : null,
    isBanned: player.isBanned,
    isMuted: player.isMuted,
    banReason: player.banReason,
    clan: clanRows[0] ?? null,
    visits: visits.map((v) => ({ ip: v.ip, country: v.country, kind: v.kind, referrer: v.referrer, embed: v.embed, createdAt: v.createdAt.toISOString() })),
    purchases: { count: orders?.count ?? 0, totalUsd: Number((orders?.totalUsd ?? 0).toFixed(2)) },
    rooms: rooms.map((room) => ({
      id: room.id,
      name: room.name,
      status: room.status,
      isHost: room.hostPlayerId === id,
      eliminated: room.stateJson.players.find((p) => p.playerId === id)?.isBankrupt ?? false,
    })),
    history: logs.map((l) => ({
      id: l.id,
      actorUsername: l.actorUsername,
      action: l.action,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
    })),
  });
});

// ---------------------------------------------------------------- rename

router.post("/admin/players/:playerId/rename", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = playerIdParam(req);
  const reason = readReason(req.body);
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  if (!id || !reason || username.length < 2 || username.length > 24) {
    res.status(400).json({ error: "Nickname must be 2–24 characters and a reason is required" });
    return;
  }
  const [player] = await db.select().from(playersTable).where(eq(playersTable.id, id));
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  if (player.role === "admin" && actor.role !== "admin") {
    res.status(403).json({ error: "Only an admin can rename an admin" });
    return;
  }
  if (player.username === username) {
    res.json({ success: true, username });
    return;
  }
  const [taken] = await db.select({ id: playersTable.id }).from(playersTable).where(eq(playersTable.username, username));
  if (taken) {
    res.status(409).json({ error: "That nickname is already taken" });
    return;
  }

  await db.update(playersTable).set({ username }).where(eq(playersTable.id, id));
  await renamePlayerInRooms(id, username);
  await audit(actor, "rename_player", "player", `${username} (#${id})`, `${player.username} → ${username} — ${reason}`);
  res.json({ success: true, username });
});

// ---------------------------------------------------------------- reset stats

router.post("/admin/players/:playerId/reset-stats", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const id = playerIdParam(req);
  const reason = readReason(req.body);
  if (!id || !reason) {
    res.status(400).json({ error: "A reason is required" });
    return;
  }
  const [player] = await db
    .update(playersTable)
    .set({ rating: 1000, wins: 0, gamesPlayed: 0 })
    .where(eq(playersTable.id, id))
    .returning();
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  await audit(actor, "reset_stats", "player", playerLabel(player), `rating=1000, wins=0, games=0 — ${reason}`);
  res.json({ success: true });
});

// ---------------------------------------------------------------- remove from a room

router.post("/admin/players/:playerId/kick", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = playerIdParam(req);
  const roomId = Number(req.body?.roomId);
  const reason = readReason(req.body);
  if (!id || !Number.isInteger(roomId) || !reason) {
    res.status(400).json({ error: "Room and reason are required" });
    return;
  }
  const [[player], [room]] = await Promise.all([
    db.select().from(playersTable).where(eq(playersTable.id, id)),
    db.select().from(roomsTable).where(eq(roomsTable.id, roomId)),
  ]);
  if (!player || !room) {
    res.status(404).json({ error: "Player or room not found" });
    return;
  }
  const result = await removePlayerFromRoom(room, id, "вилучено адміністратором");
  if (result === "not_in_room") {
    res.status(400).json({ error: "The player is not in this room's match" });
    return;
  }
  await audit(
    actor,
    "kick_from_room",
    "player",
    playerLabel(player),
    `${room.name} (#${room.id})${result === "room_closed" ? ", стіл закрито" : ""} — ${reason}`,
  );
  res.json({ success: true, result });
});

// ---------------------------------------------------------------- delete profile

type DeleteOutcome = { ok: true } | { ok: false; status: number; error: string };

/**
 * Deletes one profile. The player leaves every unfinished room first; finished
 * rooms they hosted pass to the admin who deletes them (names in match history
 * stay); clans they founded pass to another member or are disbanded if empty;
 * purchase records stay for revenue history without the player link.
 */
async function deletePlayer(actor: Staff, player: PlayerRow, reason: string): Promise<DeleteOutcome> {
  if (player.id === actor.id) return { ok: false, status: 400, error: "You cannot delete your own profile" };
  if (player.role === "admin") return { ok: false, status: 400, error: "Remove the admin role before deleting this profile" };

  for (const room of await activeRoomsOf(player.id)) {
    await removePlayerFromRoom(room, player.id, "профіль видалено");
  }

  await db.transaction(async (tx) => {
    await tx.update(roomsTable).set({ hostPlayerId: actor.id }).where(eq(roomsTable.hostPlayerId, player.id));
    await tx.delete(roomChatMessagesTable).where(eq(roomChatMessagesTable.playerId, player.id));
    await tx.update(donationOrdersTable).set({ playerId: null }).where(eq(donationOrdersTable.playerId, player.id));

    const founded = await tx.select().from(clansTable).where(eq(clansTable.createdBy, player.id));
    for (const clan of founded) {
      const [heir] = await tx
        .select()
        .from(clanMembershipsTable)
        .where(and(eq(clanMembershipsTable.clanId, clan.id), ne(clanMembershipsTable.playerId, player.id)))
        .orderBy(sql`case ${clanMembershipsTable.role} when 'leader' then 0 when 'officer' then 1 else 2 end`, asc(clanMembershipsTable.joinedAt))
        .limit(1);
      if (heir) {
        await tx.update(clansTable).set({ createdBy: heir.playerId }).where(eq(clansTable.id, clan.id));
        await tx.update(clanMembershipsTable).set({ role: "leader" }).where(eq(clanMembershipsTable.id, heir.id));
      } else {
        await tx.delete(clansTable).where(eq(clansTable.id, clan.id));
      }
    }

    // Memberships, invites, check-ins, pass progress and roulette history go with the player (ON DELETE CASCADE).
    await tx.delete(playersTable).where(eq(playersTable.id, player.id));
    await tx.insert(moderationLogsTable).values({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: "delete_player",
      targetType: "player",
      targetId: playerLabel(player),
      details: `Профіль видалено (рейтинг ${player.rating}, ігор ${player.gamesPlayed}) — ${reason}`,
    });
  });
  return { ok: true };
}

router.delete("/admin/players/:playerId", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const id = playerIdParam(req);
  const reason = readReason(req.body);
  if (!id || !reason) {
    res.status(400).json({ error: "A reason is required" });
    return;
  }
  const [player] = await db.select().from(playersTable).where(eq(playersTable.id, id));
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  const outcome = await deletePlayer(actor, player, reason);
  if (!outcome.ok) {
    res.status(outcome.status).json({ error: outcome.error });
    return;
  }
  res.json({ success: true });
});

// ---------------------------------------------------------------- clean up inactive guests

/**
 * Profiles that have not been seen for `days` days. Never touches staff,
 * active VIPs, players who paid real money, or anyone seated in an unfinished room.
 */
async function inactiveCandidates(days: number): Promise<PlayerRow[]> {
  const seen = sql`coalesce(${playersTable.lastSeenAt}, ${playersTable.createdAt})`;
  const rows = await db
    .select()
    .from(playersTable)
    .where(
      and(
        eq(playersTable.role, "player"),
        sql`${seen} < now() - make_interval(days => ${days})`,
        sql`not exists (select 1 from ${donationOrdersTable} where ${donationOrdersTable.playerId} = ${playersTable.id} and ${donationOrdersTable.amountUsd} > 0)`,
      ),
    )
    .orderBy(asc(seen))
    .limit(500);

  const seated = new Set<number>();
  const rooms = await db.select({ stateJson: roomsTable.stateJson }).from(roomsTable).where(ne(roomsTable.status, "finished"));
  for (const room of rooms) for (const p of room.stateJson.players) if (p.playerId) seated.add(p.playerId);

  return rows.filter((p) => !hasActiveVip(p) && !seated.has(p.id));
}

router.post("/admin/cleanup-inactive", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const days = Math.floor(Number(req.body?.days));
  if (!Number.isFinite(days) || days < 7 || days > 3650) {
    res.status(400).json({ error: "Choose between 7 and 3650 days" });
    return;
  }
  const candidates = await inactiveCandidates(days);

  if (req.body?.confirm !== true) {
    res.json({ count: candidates.length, sample: candidates.slice(0, 30).map((p) => p.username) });
    return;
  }
  const reason = readReason(req.body) ?? `не заходили ${days}+ днів`;
  let deleted = 0;
  for (const player of candidates) {
    const outcome = await deletePlayer(actor, player, `Масове очищення: ${reason}`);
    if (outcome.ok) deleted += 1;
  }
  res.json({ count: candidates.length, deleted });
});

// ---------------------------------------------------------------- announcement

const ANNOUNCEMENT_KEY = "announcement";
const TONES = ["info", "success", "warning"] as const;
type Announcement = { text: string; tone: (typeof TONES)[number]; updatedAt: string };

async function readAnnouncement(): Promise<Announcement | null> {
  const [row] = await db.select().from(siteSettingsTable).where(eq(siteSettingsTable.key, ANNOUNCEMENT_KEY));
  if (!row) return null;
  try {
    const value = JSON.parse(row.value) as Partial<Announcement>;
    if (!value.text) return null;
    return { text: value.text, tone: TONES.find((t) => t === value.tone) ?? "info", updatedAt: row.updatedAt.toISOString() };
  } catch {
    return null;
  }
}

/** Public: the message every player sees at the top of the game. */
router.get("/announcement", async (_req, res): Promise<void> => {
  res.json({ announcement: await readAnnouncement() });
});

router.put("/admin/announcement", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const tone = TONES.find((t) => t === req.body?.tone) ?? "info";
  if (text.length > 500) {
    res.status(400).json({ error: "The announcement is limited to 500 characters" });
    return;
  }
  if (!text) {
    await db.delete(siteSettingsTable).where(eq(siteSettingsTable.key, ANNOUNCEMENT_KEY));
    await audit(actor, "announcement", "site", "lobby", "Оголошення прибрано");
    res.json({ announcement: null });
    return;
  }
  const value = JSON.stringify({ text, tone });
  await db
    .insert(siteSettingsTable)
    .values({ key: ANNOUNCEMENT_KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: siteSettingsTable.key, set: { value, updatedAt: new Date() } });
  await audit(actor, "announcement", "site", "lobby", `[${tone}] ${text}`);
  res.json({ announcement: await readAnnouncement() });
});

// ---------------------------------------------------------------- lobby widgets

/** The lobby counters as configured, with the live values next to them. */
router.get("/admin/lobby-stats", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const [settings, live] = await Promise.all([readLobbyStats(), liveLobbyStats()]);
  res.json({ settings, live });
});

router.put("/admin/lobby-stats", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const settings = normalizeLobbyStats(req.body);
  await saveLobbyStats(settings);
  const describe = (name: string, w: { mode: string; value: number }) => `${name}: ${w.mode === "manual" ? w.value : "авто"}`;
  await audit(actor, "lobby_stats", "site", "lobby", [
    describe("онлайн", settings.online),
    describe("столи", settings.rooms),
    describe("партії", settings.games),
    `приз: ${settings.prize}`,
  ].join(", "));
  res.json({ settings, live: await liveLobbyStats() });
});

// ---------------------------------------------------------------- close all rooms of a player (moderation shortcut)

router.post("/admin/players/:playerId/close-rooms", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = playerIdParam(req);
  const reason = readReason(req.body);
  if (!id || !reason) {
    res.status(400).json({ error: "A reason is required" });
    return;
  }
  const hosted = await db
    .select()
    .from(roomsTable)
    .where(and(eq(roomsTable.hostPlayerId, id), inArray(roomsTable.status, ["waiting", "playing"])));
  for (const room of hosted) {
    const state = structuredClone(room.stateJson);
    state.turnPhase = "finished";
    await db.update(roomsTable).set({ status: "finished", stateJson: state, finishedAt: new Date() }).where(eq(roomsTable.id, room.id));
    notifyRoomChanged(room.id);
  }
  const [player] = await db.select().from(playersTable).where(eq(playersTable.id, id));
  if (player && hosted.length) {
    await audit(actor, "close_player_rooms", "player", playerLabel(player), `Закрито столів: ${hosted.length} — ${reason}`);
  }
  res.json({ success: true, closed: hosted.length });
});

export default router;
