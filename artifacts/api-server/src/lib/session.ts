import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, playersTable, type PlayerRow } from "@workspace/db";
import { ensureSeeded } from "./seed";
import { logger } from "./logger";

export const SESSION_COOKIE = "monopoly_player_id";
/**
 * Inside a game portal's frame the browser does not send our cookie (the page around it is
 * another site), so the game keeps the same signed value itself and sends it in this header.
 * Only our own page's scripts can set it, so other sites cannot act for the player.
 */
export const SESSION_HEADER = "x-lotbound-session";

function sessionValues(req: Request): string[] {
  const header = req.get(SESSION_HEADER);
  return [String(req.cookies?.[SESSION_COOKIE] ?? ""), header ? String(header) : ""];
}
const LAST_SEEN_STEP_MS = 5 * 60_000;

/**
 * The session cookie holds "<playerId>.<signature>". The signature is an HMAC
 * of the player id, so a player cannot edit the cookie to become someone else.
 *
 * The key comes from SESSION_SECRET. Without it the key is derived from
 * DATABASE_URL, which is also secret and stays the same between restarts.
 */
function sessionKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return createHash("sha256").update(`session:${secret}`).digest();
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("SESSION_SECRET or DATABASE_URL must be set to sign sessions");
  if (!warnedAboutSecret) {
    warnedAboutSecret = true;
    logger.warn("SESSION_SECRET is not set (or shorter than 16 chars); deriving the session key from DATABASE_URL");
  }
  return createHash("sha256").update(`session-from-db:${dbUrl}`).digest();
}
let warnedAboutSecret = false;

function sign(playerId: number): string {
  return createHmac("sha256", sessionKey()).update(`player:${playerId}`).digest("base64url");
}

/** Player id from the request's session cookie, only when its signature is valid. */
export function sessionPlayerId(req: Request): number | null {
  for (const value of sessionValues(req)) {
    const id = verify(value);
    if (id !== null) return id;
  }
  return null;
}

/** Returns the player id from a signed cookie value, or null if it is forged or malformed. */
function verify(value: string): number | null {
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if (!match) return null;
  const id = Number(match[1]);
  const expected = Buffer.from(sign(id));
  const given = Buffer.from(match[2]!);
  return expected.length === given.length && timingSafeEqual(expected, given) ? id : null;
}

/**
 * Old sessions stored a bare player id, which anyone could forge. They are
 * refused unless ALLOW_LEGACY_SESSIONS=1 is set for a short migration window.
 */
function legacyId(value: string): number | null {
  if (process.env.ALLOW_LEGACY_SESSIONS !== "1") return null;
  return /^\d{1,12}$/.test(value) ? Number(value) : null;
}

export class SessionRequiredError extends Error {
  constructor() {
    super("Create a guest session before using the game");
    this.name = "SessionRequiredError";
  }
}

export function setPlayerSession(res: Response, playerId: number): void {
  const value = `${playerId}.${sign(playerId)}`;
  res.setHeader("X-Lotbound-Session", value);
  res.cookie(SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export async function getActivePlayer(req: Request, res?: Response): Promise<PlayerRow> {
  await ensureSeeded();

  const rawCookie = String(req.cookies?.[SESSION_COOKIE] ?? "");
  let parsedId = sessionPlayerId(req);
  let upgradeLegacy = false;
  if (parsedId === null) {
    parsedId = legacyId(rawCookie);
    upgradeLegacy = parsedId !== null;
  }

  if (parsedId === null || parsedId <= 0) throw new SessionRequiredError();
  const [found] = await db
    .select()
    .from(playersTable)
    .where(eq(playersTable.id, parsedId));
  if (!found) throw new SessionRequiredError();
  if (upgradeLegacy && res && !res.headersSent) setPlayerSession(res, found.id);
  // "Last seen" for the admin panel; written at most every 5 minutes per player.
  if (!found.lastSeenAt || Date.now() - found.lastSeenAt.getTime() > LAST_SEEN_STEP_MS) {
    void db
      .update(playersTable)
      .set({ lastSeenAt: new Date() })
      .where(eq(playersTable.id, found.id))
      .catch((err: unknown) => logger.warn({ err }, "Could not update last seen time"));
  }
  return found;
}

export function serializePlayer(row: PlayerRow) {
  const isVip = row.isVip && (!row.vipExpiresAt || row.vipExpiresAt.getTime() > Date.now());
  return {
    id: row.id,
    username: row.username,
    role: row.role as "player" | "moderator" | "admin",
    language: row.language as "uk" | "ru" | "en" | "he" | "ka" | "es-MX",
    coins: row.coins,
    gems: row.gems,
    xp: row.xp,
    level: row.level,
    rating: row.rating,
    wins: row.wins,
    gamesPlayed: row.gamesPlayed,
    isVip,
    vipExpiresAt: row.vipExpiresAt ? row.vipExpiresAt.toISOString() : null,
    battlePassTier: row.battlePassTier,
    battlePassXp: row.battlePassXp,
    battlePassPremium: row.battlePassPremium,
    activeTitle: row.activeTitle,
    equippedTokenSkin: row.equippedTokenSkin,
    equippedDiceSkin: row.equippedDiceSkin,
    equippedBoardTheme: row.equippedBoardTheme,
    equippedAvatar: row.equippedAvatar,
    equippedAvatarFrame: row.equippedAvatarFrame,
    equippedNicknameEffect: row.equippedNicknameEffect,
    equippedAvatarEffect: row.equippedAvatarEffect,
    ownedItemIds: row.ownedItemIds ?? [],
    isMuted: row.isMuted,
    isBanned: row.isBanned,
    banReason: row.banReason ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function hasActiveVip(row: Pick<PlayerRow, "isVip" | "vipExpiresAt">): boolean {
  return row.isVip && (!row.vipExpiresAt || row.vipExpiresAt.getTime() > Date.now());
}
