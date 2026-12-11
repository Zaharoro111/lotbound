import { TOURNAMENT_PRIZE } from "./rooms";
import { Router, type IRouter } from "express";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, playersTable, roomsTable } from "@workspace/db";
import { GetLobbyOverviewResponse, GetLeaderboardResponse } from "@workspace/api-zod";
import { getActivePlayer } from "../lib/session";
import { TITLES_CATALOG } from "../lib/monopoly-engine";

const router: IRouter = Router();

router.get("/overview", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);

  // Aggregates in SQL: this is polled by every lobby viewer, so it must not
  // load every player and every room (with its game state) each time.
  const [[playerStats], [roomStats], winners] = await Promise.all([
    db
      .select({
        count: sql<number>`count(*)`.mapWith(Number),
        gamesPlayed: sql<number>`coalesce(sum(${playersTable.gamesPlayed}), 0)`.mapWith(Number),
      })
      .from(playersTable),
    db
      .select({ active: sql<number>`count(*)`.mapWith(Number) })
      .from(roomsTable)
      .where(inArray(roomsTable.status, ["waiting", "playing"])),
    db
      .select({
        name: roomsTable.name,
        winnerUsername: roomsTable.winnerUsername,
        winnerNetWorth: roomsTable.winnerNetWorth,
        finishedAt: roomsTable.finishedAt,
        createdAt: roomsTable.createdAt,
      })
      .from(roomsTable)
      .where(and(eq(roomsTable.status, "finished"), isNotNull(roomsTable.winnerUsername)))
      .orderBy(desc(roomsTable.createdAt))
      .limit(5),
  ]);

  const activeRoomsCount = roomStats?.active ?? 0;
  const totalGamesPlayed = playerStats?.gamesPlayed ?? 0;
  const playerCount = playerStats?.count ?? 0;

  const recentWinners = winners.map((r) => ({
    roomName: r.name,
    winnerUsername: r.winnerUsername ?? "Unknown",
    netWorth: r.winnerNetWorth ?? 3500,
    finishedAt: (r.finishedAt ?? r.createdAt).toISOString(),
  }));

  res.json(
    GetLobbyOverviewResponse.parse({
      onlinePlayers: Math.max(playerCount, 6) + activeRoomsCount * 2,
      activeRoomsCount,
      totalGamesPlayed,
      // Shown in the lobby as the weekly tournament prize (coins), see routes/tournament.ts.
      weeklyPrizePoolGems: TOURNAMENT_PRIZE,
      recentWinners,
    }),
  );
});

router.get("/leaderboard", async (req, res): Promise<void> => {
  const currentPlayer = await getActivePlayer(req, res);

  const topPlayers = await db
    .select()
    .from(playersTable)
    .where(eq(playersTable.isBanned, false))
    .orderBy(desc(playersTable.rating))
    .limit(25);

  const weeklyTop = topPlayers.map((p, idx) => ({
    rank: idx + 1,
    playerId: p.id,
    username: p.username,
    rating: p.rating,
    wins: p.wins,
    gamesPlayed: p.gamesPlayed,
    activeTitle: p.activeTitle,
    isVip: p.isVip,
    equippedAvatar: p.equippedAvatar,
    equippedAvatarFrame: p.equippedAvatarFrame,
    equippedAvatarEffect: p.equippedAvatarEffect,
    trophies: Math.floor(p.wins / 5) + (idx < 3 ? 3 - idx : 0),
  }));

  const titles = TITLES_CATALOG.map((t) => ({
    key: t.key,
    minRating: t.minRating,
    minWins: t.minWins,
    unlocked: currentPlayer.rating >= t.minRating && currentPlayer.wins >= t.minWins,
    rarity: t.rarity,
  }));

  res.json(GetLeaderboardResponse.parse({ weeklyTop, titles }));
});

export default router;
