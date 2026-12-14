import { createHash, timingSafeEqual } from "node:crypto";
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, moderationLogsTable, playersTable, storeItemsTable } from "@workspace/db";
import {
  GetCurrentPlayerResponse,
  UpdateCurrentPlayerBody,
  UpdateCurrentPlayerResponse,
  SwitchPlayerSessionBody,
  SwitchPlayerSessionResponse,
  CreateGuestSessionBody,
  CreateGuestSessionResponse,
} from "@workspace/api-zod";
import { getActivePlayer, serializePlayer, setPlayerSession } from "../lib/session";
import { logger } from "../lib/logger";
import { recordVisit } from "../lib/visits";

const router: IRouter = Router();

/** Failed admin password attempts per player and per IP, to stop guessing. */
const ADMIN_MAX_FAILURES = 5;
const ADMIN_LOCK_MS = 15 * 60 * 1000;
const adminFailures = new Map<string, { count: number; until: number }>();

function adminLocked(key: string): boolean {
  const entry = adminFailures.get(key);
  if (!entry) return false;
  if (entry.until < Date.now()) {
    adminFailures.delete(key);
    return false;
  }
  return entry.count >= ADMIN_MAX_FAILURES;
}

function adminFailed(key: string): void {
  const entry = adminFailures.get(key);
  const now = Date.now();
  if (adminFailures.size > 10_000) {
    for (const [k, v] of adminFailures) if (v.until < now) adminFailures.delete(k);
  }
  if (!entry || entry.until < now) adminFailures.set(key, { count: 1, until: now + ADMIN_LOCK_MS });
  else entry.count += 1;
}

function samePassword(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * Grants the admin role to the signed-in profile when the ADMIN_PASSWORD
 * secret matches. Admin rights live in the database role, never in a nickname.
 */
router.post("/auth/admin", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 8) {
    res.status(503).json({ error: "Admin login is not configured: set the ADMIN_PASSWORD secret (8+ characters)" });
    return;
  }
  const keys = [`player:${player.id}`, `ip:${req.ip ?? "unknown"}`];
  if (keys.some(adminLocked)) {
    res.status(429).json({ error: "Too many wrong passwords. Try again in 15 minutes." });
    return;
  }
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!password || password.length > 200 || !samePassword(password, expected)) {
    keys.forEach(adminFailed);
    logger.warn({ playerId: player.id }, "Wrong admin password");
    res.status(403).json({ error: "Wrong password" });
    return;
  }
  keys.forEach((key) => adminFailures.delete(key));
  void recordVisit(req, { playerId: player.id, username: player.username, kind: "login" });

  const wasAdmin = player.role === "admin";
  const [updated] = await db
    .update(playersTable)
    .set({ role: "admin" })
    .where(eq(playersTable.id, player.id))
    .returning();
  if (!wasAdmin) {
    await db.insert(moderationLogsTable).values({
      actorUsername: player.username,
      actorRole: "admin",
      action: "admin_login",
      targetType: "player",
      targetId: String(player.id),
      details: "Admin role granted by ADMIN_PASSWORD",
    });
  }
  res.json(GetCurrentPlayerResponse.parse(serializePlayer(updated!)));
});

router.get("/me", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  res.json(GetCurrentPlayerResponse.parse(serializePlayer(player)));
});

router.patch("/me", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const parsed = UpdateCurrentPlayerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateFields: Partial<typeof playersTable.$inferInsert> = {};
  if (parsed.data.username !== undefined) updateFields.username = parsed.data.username;
  if (parsed.data.language !== undefined) updateFields.language = parsed.data.language;
  if (parsed.data.activeTitle !== undefined) updateFields.activeTitle = parsed.data.activeTitle;
  if (parsed.data.equippedTokenSkin !== undefined) updateFields.equippedTokenSkin = parsed.data.equippedTokenSkin;
  if (parsed.data.equippedDiceSkin !== undefined) updateFields.equippedDiceSkin = parsed.data.equippedDiceSkin;
  if (parsed.data.equippedBoardTheme !== undefined) updateFields.equippedBoardTheme = parsed.data.equippedBoardTheme;
  if (parsed.data.equippedAvatar !== undefined) updateFields.equippedAvatar = parsed.data.equippedAvatar;
  if (parsed.data.equippedAvatarFrame !== undefined) updateFields.equippedAvatarFrame = parsed.data.equippedAvatarFrame;
  if (parsed.data.equippedNicknameEffect !== undefined) updateFields.equippedNicknameEffect = parsed.data.equippedNicknameEffect;
  if (parsed.data.equippedAvatarEffect !== undefined) updateFields.equippedAvatarEffect = parsed.data.equippedAvatarEffect;

  for (const [field, value, category] of [
    ["equippedNicknameEffect", parsed.data.equippedNicknameEffect, "nickname_effect"],
    ["equippedAvatarEffect", parsed.data.equippedAvatarEffect, "avatar_effect"],
    ["equippedAvatar", parsed.data.equippedAvatar, "avatar"],
  ] as const) {
    if (!value || value === "none") continue;
    const [item] = await db.select().from(storeItemsTable).where(eq(storeItemsTable.slug, value));
    if (!item || item.category !== category || !player.ownedItemIds.includes(item.id)) {
      res.status(403).json({ error: "You can only equip cosmetic items you own" });
      return;
    }
    updateFields[field] = value;
  }

  if (Object.keys(updateFields).length === 0) {
    res.json(UpdateCurrentPlayerResponse.parse(serializePlayer(player)));
    return;
  }

  try {
    const [updated] = await db
      .update(playersTable)
      .set(updateFields)
      .where(eq(playersTable.id, player.id))
      .returning();

    res.json(UpdateCurrentPlayerResponse.parse(serializePlayer(updated)));
  } catch (err) {
    req.log.warn({ err }, "Failed to update player profile");
    res.status(400).json({ error: "Username already taken or invalid update" });
  }
});

router.post("/auth/guest", async (req, res): Promise<void> => {
  const parsed = CreateGuestSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const username = parsed.data.username.trim();
  if (username.length < 2 || username.length > 24) {
    res.status(400).json({ error: "Nickname must be 2–24 characters" });
    return;
  }

  const [existingPlayer] = await db
    .select({ id: playersTable.id })
    .from(playersTable)
    .where(eq(playersTable.username, username))
    .limit(1);
  if (existingPlayer) {
    res.status(409).json({ error: "This nickname is already taken. Choose another one." });
    return;
  }

  try {
    const [player] = await db
      .insert(playersTable)
      .values({ username, role: "player", language: "uk" })
      .returning();
    setPlayerSession(res, player.id);
    void recordVisit(req, { playerId: player.id, username: player.username, kind: "guest" });
    res.json(CreateGuestSessionResponse.parse(serializePlayer(player)));
  } catch (err) {
    const dbError = err as { code?: string; cause?: { code?: string } };
    if (dbError.code === "23505" || dbError.cause?.code === "23505") {
      res.status(409).json({ error: "This nickname is already taken. Choose another one." });
      return;
    }
    throw err;
  }
});

router.post("/auth/session", async (req, res): Promise<void> => {
  const parsed = SwitchPlayerSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const activePlayer = await getActivePlayer(req, res);
  const username = parsed.data.username.trim();
  let [player] = await db
    .select()
    .from(playersTable)
    .where(eq(playersTable.username, username));

  if (!player) {
    const [created] = await db
      .insert(playersTable)
      .values({
        username,
        role: "player",
        language: "uk",
      })
      .returning();
    player = created;
  } else if (player.id !== activePlayer.id) {
    res.status(409).json({ error: "This profile already belongs to another session. Create a guest profile instead." });
    return;
  }

  setPlayerSession(res, player.id);

  res.json(SwitchPlayerSessionResponse.parse(serializePlayer(player)));
});

export default router;
