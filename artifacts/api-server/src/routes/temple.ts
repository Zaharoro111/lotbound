import { randomInt } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, playersTable, templeOfferingsTable } from "@workspace/db";
import { getActivePlayer, serializePlayer } from "../lib/session";
import { setTempleEffectInRooms } from "./rooms";

/**
 * Temple: offer gems, get a 50/50 blessing (+15%) or curse (-15%) on Start, jackpot and casino winnings.
 * Each gem offered buys one hour; a new offering replaces the current effect.
 */
const router: IRouter = Router();
const MAX_OFFERING = 1_000_000;
const HOUR_MS = 3_600_000;

function currentEffect(row: { templeEffect: string | null; templeEffectUntil: Date | null }) {
  if ((row.templeEffect !== "blessing" && row.templeEffect !== "curse") || !row.templeEffectUntil) return null;
  if (row.templeEffectUntil.getTime() <= Date.now()) return null;
  return { kind: row.templeEffect as "blessing" | "curse", until: row.templeEffectUntil.toISOString() };
}

function serializeOffering(o: typeof templeOfferingsTable.$inferSelect) {
  return {
    id: o.id,
    username: o.username,
    gems: o.gems,
    outcome: o.outcome as "blessing" | "curse",
    hours: o.hours,
    expiresAt: o.expiresAt.toISOString(),
    createdAt: o.createdAt.toISOString(),
  };
}

router.get("/temple", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const [recent, mine] = await Promise.all([
    db.select().from(templeOfferingsTable).orderBy(desc(templeOfferingsTable.createdAt)).limit(30),
    db.select().from(templeOfferingsTable)
      .where(eq(templeOfferingsTable.playerId, player.id))
      .orderBy(desc(templeOfferingsTable.createdAt)).limit(10),
  ]);
  res.json({
    effect: currentEffect(player),
    gems: player.gems,
    recent: recent.map(serializeOffering),
    mine: mine.map(serializeOffering),
  });
});

router.post("/temple/offer", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const gems = Number(req.body?.gems);
  const requestId = typeof req.body?.requestId === "string" ? req.body.requestId.trim() : "";
  if (!Number.isSafeInteger(gems) || gems < 1 || gems > MAX_OFFERING) {
    res.status(400).json({ error: `Offering must be a whole number from 1 to ${MAX_OFFERING}` });
    return;
  }
  if (requestId.length < 8 || requestId.length > 80) {
    res.status(400).json({ error: "Invalid request id" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(playersTable).where(eq(playersTable.id, player.id)).for("update");
    if (!locked) return { ok: false as const, status: 404, error: "Player not found" };

    // A repeated request (double click, retry) returns the first answer instead of charging again.
    const [previous] = await tx.select().from(templeOfferingsTable).where(and(
      eq(templeOfferingsTable.playerId, player.id),
      eq(templeOfferingsTable.requestId, requestId),
    ));
    if (previous) return { ok: true as const, offering: previous, player: locked, changed: false };

    if (locked.gems < gems) return { ok: false as const, status: 400, error: "Not enough gems" };

    const outcome = randomInt(2) === 0 ? "blessing" : "curse";
    const expiresAt = new Date(Date.now() + gems * HOUR_MS);
    const [updated] = await tx.update(playersTable)
      .set({ gems: locked.gems - gems, templeEffect: outcome, templeEffectUntil: expiresAt })
      .where(eq(playersTable.id, player.id))
      .returning();
    const [offering] = await tx.insert(templeOfferingsTable).values({
      playerId: player.id,
      username: locked.username,
      requestId,
      gems,
      outcome,
      hours: gems,
      expiresAt,
    }).returning();
    return { ok: true as const, offering: offering!, player: updated!, changed: true };
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  const effect = currentEffect(result.player);
  if (result.changed) await setTempleEffectInRooms(player.id, effect);
  res.json({ offering: serializeOffering(result.offering), effect, player: serializePlayer(result.player) });
});

export default router;
