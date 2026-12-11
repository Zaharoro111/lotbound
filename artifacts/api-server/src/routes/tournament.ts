import { and, desc, eq, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, roomsTable, tournamentWinsTable } from "@workspace/db";
import { getActivePlayer } from "../lib/session";
import { getKyivWeek } from "../lib/weekly-checkin";
import { getTournamentPrize } from "../lib/lobby-stats";
import { TOURNAMENT_BOTS, createTournamentRoom } from "./rooms";

/** Weekly tournament: anyone can play it right away, alone against three strong bots. */
const router: IRouter = Router();

async function activeTournamentRoomId(playerId: number): Promise<number | null> {
  const [room] = await db
    .select({ id: roomsTable.id })
    .from(roomsTable)
    .where(and(
      eq(roomsTable.hostPlayerId, playerId),
      eq(roomsTable.status, "playing"),
      sql`${roomsTable.stateJson} ? 'tournament'`,
    ))
    .orderBy(desc(roomsTable.createdAt))
    .limit(1);
  return room?.id ?? null;
}

router.get("/tournament", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const week = getKyivWeek();
  const [winners, [mine], activeRoomId, prize] = await Promise.all([
    db.select({ username: tournamentWinsTable.username, prize: tournamentWinsTable.prize, createdAt: tournamentWinsTable.createdAt })
      .from(tournamentWinsTable)
      .where(eq(tournamentWinsTable.week, week.weekStartDate))
      .orderBy(desc(tournamentWinsTable.createdAt))
      .limit(30),
    db.select({ id: tournamentWinsTable.id })
      .from(tournamentWinsTable)
      .where(and(eq(tournamentWinsTable.playerId, player.id), eq(tournamentWinsTable.week, week.weekStartDate))),
    activeTournamentRoomId(player.id),
    getTournamentPrize(),
  ]);
  res.json({
    prize,
    weekStartDate: week.weekStartDate,
    weekEndDate: week.weekEndDate,
    wonThisWeek: !!mine,
    activeRoomId,
    bots: TOURNAMENT_BOTS,
    winners: winners.map((w) => ({ ...w, createdAt: w.createdAt.toISOString() })),
  });
});

router.post("/tournament/start", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (player.isBanned) {
    res.status(403).json({ error: "Your account is banned from playing" });
    return;
  }
  // One run at a time: a second click just returns to the match in progress.
  const existing = await activeTournamentRoomId(player.id);
  if (existing) {
    res.json({ roomId: existing, resumed: true });
    return;
  }
  const room = await createTournamentRoom(player, getKyivWeek().weekStartDate, await getTournamentPrize());
  res.status(201).json({ roomId: room.id, resumed: false });
});

export default router;
