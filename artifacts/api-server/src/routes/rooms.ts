import { Router, type IRouter } from "express";
import { parseMusicAlbumUrl, type MusicAlbum } from "../lib/music-album";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  db,
  roomsTable,
  roomChatMessagesTable,
  playersTable,
  type RoomRow,
  type StoredRoomState,
  type StoredMusicNow,
  type StoredGamePlayer,
  tournamentWinsTable,
} from "@workspace/db";
import {
  ListRoomsResponse,
  CleanupFinishedRoomsResponse,
  CreateRoomBody,
  CreateRoomResponse,
  DeleteRoomParams,
  GetRoomStateParams,
  GetRoomStateResponse,
  JoinRoomParams,
  JoinRoomBody,
  JoinRoomResponse,
  StartRoomParams,
  StartRoomResponse,
  RollDiceParams,
  RollDiceResponse,
  ChooseEventCardParams,
  ChooseEventCardBody,
  ChooseEventCardResponse,
  PayLandingChargeParams,
  PayLandingChargeResponse,
  DeclareBankruptcyParams,
  DeclareBankruptcyResponse,
  BuyPropertyParams,
  BuyPropertyResponse,
  PlaceCasinoBetParams,
  PlaceCasinoBetBody,
  PlaceCasinoBetResponse,
  DeclinePropertyParams,
  DeclinePropertyResponse,
  PlaceAuctionBidParams,
  PlaceAuctionBidBody,
  PlaceAuctionBidResponse,
  ResolveAuctionParams,
  ResolveAuctionResponse,
  BuildHouseParams,
  PayJailReleaseParams,
  PayJailReleaseResponse,
  BuildHouseBody,
  BuildHouseResponse,
  UpdateRoomEconomyParams,
  UpdateRoomEconomyBody,
  UpdateRoomEconomyResponse,
  ToggleMortgageParams,
  ToggleMortgageBody,
  ToggleMortgageResponse,
  TakeBankLoanParams,
  TakeBankLoanBody,
  TakeBankLoanResponse,
  RepayBankLoanParams,
  RepayBankLoanBody,
  RepayBankLoanResponse,
  CreateTradeOfferParams,
  CreateTradeOfferBody,
  CreateTradeOfferResponse,
  RespondTradeOfferParams,
  RespondTradeOfferBody,
  RespondTradeOfferResponse,
  EndTurnParams,
  EndTurnResponse,
  SendChatMessageParams,
  SetRoomMusicParams,
  SetRoomAlbumParams,
  SetRoomAlbumBody,
  SetRoomAlbumResponse,
  SurrenderRoomParams,
  SurrenderRoomResponse,
  SetRoomMusicBody,
  SetRoomMusicResponse,
  SendChatMessageBody,
  SendChatMessageResponse,
} from "@workspace/api-zod";
import { recordBattlePassTaskProgress } from "../lib/battle-pass";
import { getActivePlayer, hasActiveVip } from "../lib/session";
import { logger } from "../lib/logger";
import { notifyRoomChanged, subscribeRoom } from "../lib/room-events";
import { openEventStream, type StreamWriter } from "../lib/compress";
import { recordClanMatchResults } from "./clans";
import { MATCH_XP, MODE_RULES, applyModeToBoard, levelForXp, modeAvailability, type RoomMode } from "../lib/room-modes";
import {
  PLAYER_COLORS,
  createInitialBoard,
  createPropertyGambleBoard,
  addLog,
  rollDiceForPlayer,
  chooseEventCardForPlayer,
  buyCurrentTile,
  getPendingLandingCharge,
  canDeclareBankruptcyForCharge,
  payLandingCharge,
  declarePlayerBankruptcy,
  placeCasinoBet,
  startAuction,
  placeBid,
  resolveActiveAuction,
  buildHouseOnTile,
  mustPayJailRelease,
  payJailRelease,
  toggleMortgageTile,
  takeLoan,
  repayLoan,
  proposeTrade,
  respondTrade,
  advanceTurn,
  botTurnDueAt,
  eliminateForTimeout,
  removePlayerFromMatch,
  turnDeadlineAt,
  runPendingBotTurn,
  calculateNetWorth,
} from "../lib/monopoly-engine";

const router: IRouter = Router();

/**
 * Who may press a turn button for `gp`: the player themself or an admin.
 * Bots are played only by the server (their turn waits a few seconds so the
 * previous move can finish on screen), so other players may not act for them.
 */
function canActFor(
  _state: { players: { playerId: number | null }[] },
  gp: { isBot: boolean; playerId: number | null },
  player: { id: number; role: string },
): boolean {
  if (player.role === "admin") return true;
  if (gp.isBot) return false;
  return gp.playerId === player.id;
}

const BOT_NAMES = ["Бот Артем", "Бот Софія", "Бот Максим", "Бот Ірина"];

function serializeRoomSummary(room: RoomRow, viewerPlayerId?: number) {
  return {
    id: room.id,
    name: room.name,
    hostUsername: room.hostUsername,
    status: room.status as "waiting" | "playing" | "finished",
    playerCount: room.stateJson.players.length,
    maxPlayers: room.maxPlayers,
    isPrivate: room.isPrivate,
    isRanked: room.isRanked,
    roomMode: room.roomMode as RoomMode,
    startingCash: room.startingCash,
    creditLimit: room.creditLimit,
    turnTimerSec: room.turnTimerSec,
    createdAt: room.createdAt.toISOString(),
    ...(viewerPlayerId === undefined ? {} : { isHost: room.hostPlayerId === viewerPlayerId }),
  };
}

/** Chat messages sent with each room update; older ones stay in the database. */
const CHAT_HISTORY_LIMIT = 100;

/** The room's album: its own column, or (rooms made before the column) the copy in stateJson. */
function roomAlbum(room: RoomRow): MusicAlbum | null {
  return room.musicAlbum ?? room.stateJson.musicAlbum ?? null;
}

/** Validates a VIP album link and the "everyone together" choice (YouTube only). */
function checkAlbumRequest(
  player: { isVip: boolean; vipExpiresAt: Date | null },
  url: string,
  shared: boolean,
): { album: MusicAlbum } | { status: number; error: string } {
  if (!hasActiveVip(player)) return { status: 403, error: "Музичний альбом у кімнаті доступний лише з VIP" };
  const album = parseMusicAlbumUrl(url);
  if (!album) {
    return { status: 400, error: "Посилання на альбом не підходить: потрібен плейлист YouTube / YouTube Music, альбом чи плейлист Spotify або сет SoundCloud" };
  }
  if (shared) {
    if (album.provider !== "youtube") return { status: 400, error: "Спільна музика для всіх працює лише з плейлистами YouTube / YouTube Music" };
    album.shared = true;
  }
  return { album };
}

function serializeMusicNow(m: StoredMusicNow) {
  return { index: m.index, position: m.position, paused: m.paused, ageMs: Math.max(0, Date.now() - Date.parse(m.updatedAt)) };
}

async function buildGameStatePayload(room: RoomRow) {
  const messages = (
    await db
      .select()
      .from(roomChatMessagesTable)
      .where(eq(roomChatMessagesTable.roomId, room.id))
      .orderBy(desc(roomChatMessagesTable.id))
      .limit(CHAT_HISTORY_LIMIT)
  ).reverse();

  const state = room.stateJson;
  const album = roomAlbum(room);
  const currentPlayer = state.players.find((player) => player.id === state.currentTurnGamePlayerId);
  const charge = getPendingLandingCharge(state, currentPlayer);
  return {
    room: serializeRoomSummary(room),
    players: state.players,
    board: state.board,
    jackpotPool: state.jackpotPool ?? 0,
    currentTurnGamePlayerId: state.currentTurnGamePlayerId,
    turnPhase: state.turnPhase,
    pendingEventCardChoice: state.pendingEventCardChoice
      ? {
          playerId: state.pendingEventCardChoice.playerId,
          cardCount: state.pendingEventCardChoice.cardKeys.length,
        }
      : null,
    lastDice: state.lastDice,
    turnNumber: state.turnNumber,
    roundNumber: state.roundNumber ?? null,
    roundLimit: state.rules?.roundLimit ?? null,
    turnStartedAt: state.turnStartedAt ?? room.createdAt.toISOString(),
    // For the end-of-match summary.
    matchStartedAt: state.matchStartedAt ?? room.createdAt.toISOString(),
    finishedAt: room.finishedAt ? room.finishedAt.toISOString() : null,
    winnerNetWorth: room.winnerNetWorth ?? null,
    musicAlbum: album ? { ...album, shared: album.shared ?? false, hostPlayerId: room.hostPlayerId } : null,
    musicNow: album?.shared && room.musicNow ? serializeMusicNow(room.musicNow) : null,
    pendingCharge: charge && currentPlayer
      ? {
          ...charge,
          canDeclareBankruptcy: canDeclareBankruptcyForCharge(
            state,
            currentPlayer,
            charge.amount,
            room.creditLimit,
          ),
        }
      : null,
    winnerGamePlayerId: state.winnerGamePlayerId,
    activeAuction: state.activeAuction,
    pendingTrades: state.pendingTrades,
    recentEvents: state.recentEvents,
    chatMessages: messages.map((m) => ({
      id: m.id,
      roomId: m.roomId,
      playerId: m.playerId,
      username: m.username,
      isVip: m.isVip,
      role: m.role as "player" | "moderator" | "admin",
      text: m.isDeleted ? "[Повідомлення видалено модератором]" : m.text,
      isDeleted: m.isDeleted,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

function normalizeCashBalances(state: StoredRoomState): boolean {
  let changed = false;
  for (const player of state.players) {
    if (!Number.isFinite(player.cash) || player.cash < 0) {
      player.cash = 0;
      addLog(state, "system", `${player.username}: баланс приведён к 0$, отрицательный баланс удалён.`);
      changed = true;
    }
  }
  return changed;
}

type StateGuard = { turnNumber: number; turnPhase: string };

/**
 * When the last real player is out (surrender, bankruptcy, removed by an admin),
 * nobody is left to watch the bots, so the match ends: the richest bot wins.
 */
function endIfOnlyBotsLeft(state: StoredRoomState): void {
  if (state.turnPhase === "finished" || state.turnPhase === "waiting") return;
  if (!state.players.some((p) => !p.isBot)) return;
  const alive = state.players.filter((p) => !p.isBankrupt);
  if (alive.length === 0 || !alive.every((p) => p.isBot)) return;
  const best = alive.reduce((a, b) => (calculateNetWorth(state, b) > calculateNetWorth(state, a) ? b : a));
  state.winnerGamePlayerId = best.id;
  state.turnPhase = "finished";
  state.activeAuction = null;
  delete state.pendingEventCardChoice;
  addLog(state, "system", `Живих гравців не лишилось — партію завершено. Перемагає ${best.username} з найбільшим капіталом.`);
}

async function saveRoomState(
  room: RoomRow,
  state: StoredRoomState,
  roomEconomy: Partial<Pick<RoomRow, "startingCash" | "creditLimit">> = {},
): Promise<RoomRow> {
  return (await writeRoomState(room, state, roomEconomy))!;
}

/**
 * Saves the room. With `guard`, the save only happens if the stored turn is
 * still the one this change was computed from (returns undefined otherwise),
 * so two requests can never both play the same timed step.
 */
async function writeRoomState(
  room: RoomRow,
  state: StoredRoomState,
  roomEconomy: Partial<Pick<RoomRow, "startingCash" | "creditLimit">> = {},
  guard?: StateGuard,
): Promise<RoomRow | undefined> {
  normalizeCashBalances(state);
  endIfOnlyBotsLeft(state);
  state.turnStartedAt ??= new Date().toISOString();
  let status = room.status;
  let winnerUsername = room.winnerUsername;
  let winnerNetWorth = room.winnerNetWorth;
  let finishedAt = room.finishedAt;
  const finishingNow = state.turnPhase === "finished" && status !== "finished";
  const winner = finishingNow ? state.players.find((p) => p.id === state.winnerGamePlayerId) : undefined;

  if (finishingNow) {
    status = "finished";
    finishedAt = new Date();
    if (winner) {
      winnerUsername = winner.username;
      winnerNetWorth = calculateNetWorth(state, winner);
    }
  }

  // Weekly tournament: the first win of the week pays the prize; later wins are just wins.
  let tournamentAward: { playerId: number; username: string; week: string; prize: number } | null = null;
  if (finishingNow && state.tournament) {
    if (winner?.playerId) {
      const [already] = await db
        .select({ id: tournamentWinsTable.id })
        .from(tournamentWinsTable)
        .where(and(eq(tournamentWinsTable.playerId, winner.playerId), eq(tournamentWinsTable.week, state.tournament.week)));
      if (already) {
        addLog(state, "system", `${winner.username} виграє турнір! Приз цього тижня вже отримано — наступний буде з понеділка.`);
      } else {
        tournamentAward = { playerId: winner.playerId, username: winner.username, week: state.tournament.week, prize: state.tournament.prize };
        addLog(state, "system", `🏆 ${winner.username} виграє тижневий турнір і отримує ${state.tournament.prize.toLocaleString("uk-UA")} монет!`);
      }
    } else {
      addLog(state, "system", "Турнір виграли боти. Спробуйте ще раз — кількість спроб не обмежена.");
    }
  }

  const where = guard
    ? and(
        eq(roomsTable.id, room.id),
        sql`(${roomsTable.stateJson}->>'turnNumber')::int = ${guard.turnNumber}`,
        sql`${roomsTable.stateJson}->>'turnPhase' = ${guard.turnPhase}`,
      )
    : eq(roomsTable.id, room.id);

  const [updated] = await db
    .update(roomsTable)
    .set({
      status,
      stateJson: state,
      winnerUsername,
      winnerNetWorth,
      finishedAt,
      ...roomEconomy,
    })
    .where(where)
    .returning();
  if (!updated) return undefined;

  if (finishingNow) {
    if (winner) {
      if (winner.playerId) {
        const [winnerRow] = await db
          .select()
          .from(playersTable)
          .where(eq(playersTable.id, winner.playerId));
        if (winnerRow) {
          const xpBonus = Math.round(250 * (hasActiveVip(winnerRow) ? 1.15 : 1));
          await db
            .update(playersTable)
            .set({
              wins: winnerRow.wins + 1,
              gamesPlayed: winnerRow.gamesPlayed + 1,
              rating: winnerRow.rating + (room.isRanked ? 35 : 0),
              xp: winnerRow.xp + xpBonus,
              level: Math.max(winnerRow.level, levelForXp(winnerRow.xp + xpBonus)),
              coins: winnerRow.coins + 350,
            })
            .where(eq(playersTable.id, winnerRow.id));
        }
      }
    }
    // Everyone else who played it out also earns XP, so levels (and room modes) open with play.
    const others = state.players
      .filter((p) => !p.isBot && p.playerId && p.id !== winner?.id)
      .map((p) => p.playerId!);
    if (others.length) {
      // A match abandoned in its first turns still counts as played, but gives no XP.
      const xp = state.turnNumber >= 6 ? MATCH_XP : 0;
      await db
        .update(playersTable)
        .set({
          gamesPlayed: sql`${playersTable.gamesPlayed} + 1`,
          xp: sql`${playersTable.xp} + ${xp}`,
          level: sql`GREATEST(${playersTable.level}, FLOOR((1 + SQRT(1 + (${playersTable.xp} + ${xp}) / 25.0)) / 2)::int)`,
        })
        .where(inArray(playersTable.id, others));
    }
    await recordClanMatchResults(state, room.id);
    if (tournamentAward) {
      const inserted = await db
        .insert(tournamentWinsTable)
        .values({ ...tournamentAward, roomId: room.id })
        .onConflictDoNothing()
        .returning({ id: tournamentWinsTable.id });
      if (inserted.length) {
        await db
          .update(playersTable)
          .set({ coins: sql`${playersTable.coins} + ${tournamentAward.prize}` })
          .where(eq(playersTable.id, tournamentAward.playerId));
      }
    }
  }

  notifyRoomChanged(room.id);
  return updated;
}

async function advanceFinishedTurnOrExpiredAuction(
  room: RoomRow,
): Promise<{ room: RoomRow; advanced: boolean }> {
  const state = structuredClone(room.stateJson);
  const now = Date.now();

  if (!state.turnStartedAt || !Number.isFinite(Date.parse(state.turnStartedAt))) {
    state.turnStartedAt = new Date(now).toISOString();
    return { room: await saveRoomState(room, state), advanced: false };
  }

  if (room.status !== "playing" || state.turnPhase === "finished" || state.turnPhase === "waiting") {
    return { room, advanced: false };
  }

  const expiredAuction = state.turnPhase === "auction" &&
    !!state.activeAuction &&
    Date.parse(state.activeAuction.endsAt) <= now;
  const actionComplete = state.turnPhase === "end_turn";
  const botDue = botTurnDueAt(state);
  const botReady = botDue !== null && botDue <= now;
  const deadline = turnDeadlineAt(state, room.turnTimerSec);
  const timedOut = deadline !== null && deadline <= now;

  if (!expiredAuction && !actionComplete && !botReady && !timedOut) return { room, advanced: false };

  const guard: StateGuard = { turnNumber: state.turnNumber, turnPhase: state.turnPhase };
  if (timedOut) {
    eliminateForTimeout(state);
  } else if (botReady) {
    runPendingBotTurn(state, room.creditLimit);
  } else {
    if (expiredAuction) {
      resolveActiveAuction(state);
      addLog(state, "system", "Час аукціону завершився. Хід передано далі.");
    } else {
      addLog(state, "system", "Хід завершено. Передаємо хід далі.");
    }
    advanceTurn(state);
  }
  state.turnStartedAt = new Date().toISOString();
  const saved = await writeRoomState(room, state, {}, guard);
  if (!saved) {
    // Another request already played this step; use what it saved.
    const [fresh] = await db.select().from(roomsTable).where(eq(roomsTable.id, room.id));
    return { room: fresh ?? room, advanced: false };
  }
  return { room: saved, advanced: true };
}

function isTurnComplete(state: StoredRoomState): boolean {
  return (state.turnPhase as string) === "end_turn";
}


/**
 * Room list for the lobby (polled every few seconds). Reads only the columns it
 * shows and counts players in SQL, instead of loading every room ever played
 * with its whole game state.
 */
router.get("/rooms", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const columns = {
    id: roomsTable.id,
    name: roomsTable.name,
    hostUsername: roomsTable.hostUsername,
    hostPlayerId: roomsTable.hostPlayerId,
    status: roomsTable.status,
    playerCount: sql<number>`jsonb_array_length(${roomsTable.stateJson}->'players')`.mapWith(Number),
    maxPlayers: roomsTable.maxPlayers,
    isPrivate: roomsTable.isPrivate,
    isRanked: roomsTable.isRanked,
    roomMode: roomsTable.roomMode,
    startingCash: roomsTable.startingCash,
    creditLimit: roomsTable.creditLimit,
    turnTimerSec: roomsTable.turnTimerSec,
    createdAt: roomsTable.createdAt,
  };
  // A finished match leaves the table list at once. The row itself stays: it holds the
  // lobby stats ("matches played", recent winners) and clan points.
  const active = await db.select(columns).from(roomsTable).where(ne(roomsTable.status, "finished"));
  const byId = new Map<number, (typeof active)[number]>();
  for (const room of active) byId.set(room.id, room);
  const rooms = [...byId.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  res.json(
    ListRoomsResponse.parse(
      rooms.map(({ hostPlayerId, createdAt, ...room }) => ({
        ...room,
        status: room.status as "waiting" | "playing" | "finished",
        roomMode: room.roomMode as RoomMode,
        createdAt: createdAt.toISOString(),
        isHost: hostPlayerId === player.id,
      })),
    ),
  );
});

router.delete("/rooms/finished", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const deletedRooms = await db
    .delete(roomsTable)
    .where(and(eq(roomsTable.hostPlayerId, player.id), eq(roomsTable.status, "finished")))
    .returning({ id: roomsTable.id });
  deletedRooms.forEach((deleted) => notifyRoomChanged(deleted.id));

  res.json(CleanupFinishedRoomsResponse.parse({ deletedCount: deletedRooms.length }));
});

router.post("/rooms", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (player.isBanned) {
    res.status(403).json({ error: "Your account is banned from creating rooms" });
    return;
  }

  const parsed = CreateRoomBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    name,
    maxPlayers,
    isPrivate = false,
    password,
    isRanked = true,
    roomMode = "classic",
    botCount = 0,
    musicAlbumUrl,
    musicShared = false,
  } = parsed.data;
  let musicAlbum: MusicAlbum | undefined;
  if (musicAlbumUrl?.trim()) {
    const checked = checkAlbumRequest(player, musicAlbumUrl, musicShared);
    if ("error" in checked) {
      res.status(checked.status).json({ error: checked.error });
      return;
    }
    musicAlbum = checked.album;
  }
  const modeRules = MODE_RULES[roomMode];
  const access = modeAvailability(roomMode, player);
  if (!access.available) {
    res.status(403).json({
      error: access.reason === "weekend"
        ? "Цей режим відкритий лише в суботу та неділю"
        : `Цей режим відкривається з ${modeRules.minLevel} рівня`,
    });
    return;
  }
  // The mode sets the economy; a VIP's private casual table may still change it.
  const {
    startingCash = modeRules.startingCash,
    creditLimit = modeRules.creditLimit,
    turnTimerSec = modeRules.turnTimerSec,
  } = parsed.data;
  const effectiveIsRanked = modeRules.rankedAllowed ? isRanked : false;
  const botCasualPreset = botCount > 0 && !isPrivate && !effectiveIsRanked;
  const customRules = !botCasualPreset && (
    startingCash !== modeRules.startingCash || creditLimit !== modeRules.creditLimit || turnTimerSec !== modeRules.turnTimerSec
  );
  if (customRules && (!hasActiveVip(player) || !isPrivate || effectiveIsRanked)) {
    res.status(403).json({ error: "Custom room rules require active VIP, a private room, and casual mode" });
    return;
  }

  const actualBots = Math.min(botCount, maxPlayers - 1);
  const players: StoredRoomState["players"] = [
    {
      id: 1,
      playerId: player.id,
      username: player.username,
      isBot: false,
      color: PLAYER_COLORS[0],
      position: 0,
      cash: startingCash,
      debt: 0,
      loanInterestDue: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isVip: hasActiveVip(player),
      activeTitle: player.activeTitle,
      tokenSkin: player.equippedTokenSkin,
      diceSkin: player.equippedDiceSkin,
      skipNextTurn: false,
      moveBackwardNextTurn: false,
      moveBackwardOnNextMove: false,
      nicknameEffect: player.equippedNicknameEffect,
      avatarEffect: player.equippedAvatarEffect,
      avatarFrame: player.equippedAvatarFrame,
      avatar: player.equippedAvatar,
    },
  ];

  for (let i = 0; i < actualBots; i++) {
    players.push({
      id: i + 2,
      playerId: null,
      username: BOT_NAMES[i % BOT_NAMES.length],
      isBot: true,
      color: PLAYER_COLORS[(i + 1) % PLAYER_COLORS.length],
      position: 0,
      cash: startingCash,
      debt: 0,
      loanInterestDue: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isVip: false,
      activeTitle: "broker",
      tokenSkin: "classic_gold",
      diceSkin: "ivory_classic",
      skipNextTurn: false,
      moveBackwardNextTurn: false,
      moveBackwardOnNextMove: false,
    });
  }

  const autoStart = players.length >= 2 && actualBots > 0;
  const initialState: StoredRoomState = {
    players,
    board: roomMode === "property_gamble" ? createPropertyGambleBoard() : applyModeToBoard(roomMode, createInitialBoard()),
    rules: {
      startBonus: modeRules.startBonus,
      jackpotShare: modeRules.jackpotShare,
      ...(modeRules.roundLimit ? { roundLimit: modeRules.roundLimit } : {}),
    },
    roundNumber: 1,
    jackpotPool: 0,
    currentTurnGamePlayerId: 1,
    turnPhase: autoStart ? "roll" : "waiting",
    lastDice: [],
    turnNumber: autoStart ? 1 : 0,
    turnStartedAt: new Date().toISOString(),
    ...(autoStart ? { matchStartedAt: new Date().toISOString() } : {}),
    winnerGamePlayerId: null,
    activeAuction: null,
    pendingTrades: [],
    recentEvents: [
      {
        id: 1,
        type: "system",
        text: autoStart
          ? `Кімнату «${name}» створено! Партія стартувала, перший хід — ${player.username}.`
          : `Кімнату «${name}» створено. Очікування гравців...`,
        createdAt: new Date().toISOString(),
      },
    ],
    nextLogId: 2,
    nextTradeId: 1,
  };

  const [created] = await db
    .insert(roomsTable)
    .values({
      name,
      hostPlayerId: player.id,
      hostUsername: player.username,
      status: autoStart ? "playing" : "waiting",
      maxPlayers,
      isPrivate,
      password: password ?? null,
      isRanked: effectiveIsRanked,
      roomMode,
      startingCash,
      creditLimit,
      turnTimerSec,
      stateJson: initialState,
      musicAlbum: musicAlbum ?? null,
    })
    .returning();

  const payload = await buildGameStatePayload(created);
  res.status(201).json(CreateRoomResponse.parse(payload));
});

/**
 * Live room updates (Server-Sent Events). Every viewer of a room shares one
 * stream entry: when the room changes, its state is built once and written to
 * all of them. While anyone watches, timed events (auction end, finished turn)
 * are advanced by the server instead of waiting for the next poll.
 */
type RoomStream = {
  clients: Set<StreamWriter>;
  unsubscribe: (() => void) | null;
  busy: boolean;
  again: boolean;
  tick: NodeJS.Timeout | null;
};
const roomStreams = new Map<number, RoomStream>();

function sseEvent(name: string, data: unknown): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

function scheduleRoomTick(roomId: number, room: RoomRow) {
  const entry = roomStreams.get(roomId);
  if (!entry) return;
  if (entry.tick) clearTimeout(entry.tick);
  entry.tick = null;
  const state = room.stateJson;
  if (room.status !== "playing") return;
  let delay: number | null = null;
  if (state.turnPhase === "auction" && state.activeAuction) {
    delay = Math.max(0, Date.parse(state.activeAuction.endsAt) - Date.now()) + 100;
  } else if ((state.turnPhase as string) === "end_turn") {
    delay = 300;
  } else {
    const due = botTurnDueAt(state) ?? turnDeadlineAt(state, room.turnTimerSec);
    if (due !== null) delay = Math.max(0, due - Date.now()) + 50;
  }
  if (delay === null || !Number.isFinite(delay)) return;
  entry.tick = setTimeout(() => {
    entry.tick = null;
    void (async () => {
      const [fresh] = await db.select().from(roomsTable).where(eq(roomsTable.id, roomId));
      // Saving notifies the room, which broadcasts and schedules the next tick.
      if (fresh) await advanceFinishedTurnOrExpiredAuction(fresh);
    })().catch((err) => logger.warn({ err, roomId }, "Room timer tick failed"));
  }, Math.min(delay, 2_147_000_000));
}

async function broadcastRoom(roomId: number) {
  const entry = roomStreams.get(roomId);
  if (!entry) return;
  if (entry.busy) {
    entry.again = true;
    return;
  }
  entry.busy = true;
  try {
    do {
      entry.again = false;
      const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, roomId));
      const message = room
        ? sseEvent("state", GetRoomStateResponse.parse(await buildGameStatePayload(room)))
        : sseEvent("gone", {});
      for (const client of entry.clients) client.write(message);
      if (room) scheduleRoomTick(roomId, room);
    } while (entry.again && roomStreams.has(roomId));
  } catch (err) {
    logger.warn({ err, roomId }, "Room broadcast failed");
  } finally {
    entry.busy = false;
  }
}

router.get("/rooms/:roomId/stream", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);
  const params = GetRoomStateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const roomId = params.data.roomId;
  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  res.status(200).set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  const out = openEventStream(req, res);
  out.write("retry: 2000\n\n");

  let entry = roomStreams.get(roomId);
  if (!entry) {
    entry = { clients: new Set(), unsubscribe: null, busy: false, again: false, tick: null };
    roomStreams.set(roomId, entry);
    const created = entry;
    void subscribeRoom(roomId, () => void broadcastRoom(roomId)).then((unsubscribe) => {
      if (roomStreams.get(roomId) === created) created.unsubscribe = unsubscribe;
      else unsubscribe();
    });
  }
  entry.clients.add(out);
  const current = entry;

  const heartbeat = setInterval(() => out.write(": ping\n\n"), 20_000);
  req.on("close", () => {
    clearInterval(heartbeat);
    current.clients.delete(out);
    out.end();
    if (current.clients.size === 0 && roomStreams.get(roomId) === current) {
      roomStreams.delete(roomId);
      current.unsubscribe?.();
      if (current.tick) clearTimeout(current.tick);
    }
  });

  try {
    out.write(sseEvent("state", GetRoomStateResponse.parse(await buildGameStatePayload(room))));
    scheduleRoomTick(roomId, room);
  } catch (err) {
    logger.warn({ err, roomId }, "Initial room stream snapshot failed");
  }
});

router.get("/rooms/:roomId", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);
  const params = GetRoomStateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const normalizedState = structuredClone(room.stateJson);
  const normalizedRoom = normalizeCashBalances(normalizedState)
    ? await saveRoomState(room, normalizedState)
    : room;
  const { room: currentRoom } = await advanceFinishedTurnOrExpiredAuction(normalizedRoom);
  const payload = await buildGameStatePayload(currentRoom);
  res.json(GetRoomStateResponse.parse(payload));
});

router.delete("/rooms/:roomId", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = DeleteRoomParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  if (room.hostPlayerId !== player.id) {
    res.status(403).json({ error: "Only the room host can delete it" });
    return;
  }

  await db.delete(roomsTable).where(eq(roomsTable.id, room.id));
  notifyRoomChanged(room.id);
  res.sendStatus(204);
});

router.use("/rooms/:roomId", async (req, res, next): Promise<void> => {
  if (req.method !== "POST") {
    next();
    return;
  }

  const pathname = req.originalUrl.split("?")[0];
  if (/\/rooms\/[^/]+\/(join|start|trades|chat|music|surrender|album)(\/|$)/.test(pathname)) {
    next();
    return;
  }

  const rawRoomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
  const roomId = Number(rawRoomId);
  if (!Number.isInteger(roomId) || roomId < 1) {
    next();
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, roomId));
  if (!room) {
    next();
    return;
  }

  const result = await advanceFinishedTurnOrExpiredAuction(room);
  if (!result.advanced) {
    next();
    return;
  }

  res.status(409).json({ error: "Хід завершився за таймером. Стан гри оновлено." });
});

router.post("/rooms/:roomId/join", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = JoinRoomParams.safeParse(req.params);
  const body = JoinRoomBody.safeParse(req.body ?? {});
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const alreadyIn = state.players.some((p) => p.playerId === player.id);
  if (!alreadyIn) {
    if (room.status !== "waiting") {
      res.status(400).json({ error: "Match already started" });
      return;
    }
    if (state.players.length >= room.maxPlayers) {
      res.status(400).json({ error: "Room is full" });
      return;
    }
    if (room.isPrivate && room.password && room.password !== body.data.password) {
      res.status(403).json({ error: "Incorrect room password" });
      return;
    }

    const nextId = state.players.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    state.players.push({
      id: nextId,
      playerId: player.id,
      username: player.username,
      isBot: false,
      color: PLAYER_COLORS[(nextId - 1) % PLAYER_COLORS.length],
      position: 0,
      cash: room.startingCash,
      debt: 0,
      loanInterestDue: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isVip: hasActiveVip(player),
      activeTitle: player.activeTitle,
      tokenSkin: player.equippedTokenSkin,
      diceSkin: player.equippedDiceSkin,
      skipNextTurn: false,
      moveBackwardNextTurn: false,
      moveBackwardOnNextMove: false,
      nicknameEffect: player.equippedNicknameEffect,
      avatarEffect: player.equippedAvatarEffect,
      avatarFrame: player.equippedAvatarFrame,
      avatar: player.equippedAvatar,
    });
    addLog(state, "system", `${player.username} приєднався до кімнати.`);
  }

  const updated = await saveRoomState(room, state);
  const payload = await buildGameStatePayload(updated);
  res.json(JoinRoomResponse.parse(payload));
});

router.post("/rooms/:roomId/start", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);
  const params = StartRoomParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  if (state.players.length < 2) {
    const nextId = state.players.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    state.players.push({
      id: nextId,
      playerId: null,
      username: BOT_NAMES[0],
      isBot: true,
      color: PLAYER_COLORS[1],
      position: 0,
      cash: room.startingCash,
      debt: 0,
      loanInterestDue: 0,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isVip: false,
      activeTitle: "auctioneer",
      tokenSkin: "classic_gold",
      diceSkin: "ivory_classic",
      skipNextTurn: false,
      moveBackwardNextTurn: false,
      moveBackwardOnNextMove: false,
    });
  }

  state.currentTurnGamePlayerId = state.players[0].id;
  state.turnPhase = "roll";
  state.turnNumber = 1;
  state.turnStartedAt = new Date().toISOString();
  state.matchStartedAt = state.turnStartedAt;
  addLog(state, "system", `Партію розпочато! Перший хід — ${state.players[0].username}.`);

  const [updated] = await db
    .update(roomsTable)
    .set({ status: "playing", stateJson: state })
    .where(eq(roomsTable.id, room.id))
    .returning();
  notifyRoomChanged(room.id);

  const payload = await buildGameStatePayload(updated);
  res.json(StartRoomResponse.parse(payload));
});

router.post("/rooms/:roomId/roll", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = RollDiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  if (state.turnPhase !== "roll") {
    res.status(400).json({ error: "Cannot roll dice in the current phase" });
    return;
  }

  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp) {
    res.status(400).json({ error: "Current turn player not found" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  if (mustPayJailRelease(currentGp)) {
    res.status(400).json({ error: "Спроби на дубль вичерпано: сплатіть 200 000$, щоб вийти з в'язниці" });
    return;
  }

  await refreshTempleEffect(currentGp);
  rollDiceForPlayer(state, currentGp);
  if (isTurnComplete(state)) {
    advanceTurn(state);
  }
  const updated = await saveRoomState(room, state);
  if (currentGp.playerId) await recordBattlePassTaskProgress(currentGp.playerId, "rolls");
  res.json(RollDiceResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/jail/pay", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = PayJailReleaseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp) {
    res.status(400).json({ error: "Current turn player not found" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  const result = payJailRelease(state, currentGp);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  const updated = await saveRoomState(room, state);
  res.json(PayJailReleaseResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/event-card", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = ChooseEventCardParams.safeParse(req.params);
  const body = ChooseEventCardBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid event card selection" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp || state.turnPhase !== "event_card_choice") {
    res.status(400).json({ error: "No event card choice is pending" });
    return;
  }
  if (currentGp.isBot || !canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  await refreshTempleEffect(currentGp);
  const result = chooseEventCardForPlayer(state, currentGp, body.data.slot);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  if (isTurnComplete(state)) {
    advanceTurn(state);
  }
  const updated = await saveRoomState(room, state);
  res.json(ChooseEventCardResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/pay", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = PayLandingChargeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp || state.turnPhase !== "action") {
    res.status(400).json({ error: "No payment is pending" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  const result = payLandingCharge(state, currentGp);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  if (isTurnComplete(state)) {
    advanceTurn(state);
  }
  const updated = await saveRoomState(room, state);
  res.json(PayLandingChargeResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/bankruptcy", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = DeclareBankruptcyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp || state.turnPhase !== "action") {
    res.status(400).json({ error: "No unpaid landing charge is pending" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }
  const charge = getPendingLandingCharge(state, currentGp);
  if (!charge || !canDeclareBankruptcyForCharge(state, currentGp, charge.amount, room.creditLimit)) {
    res.status(400).json({ error: "Use available bank credit or mortgageable assets before bankruptcy" });
    return;
  }

  declarePlayerBankruptcy(state, currentGp);
  if (isTurnComplete(state)) {
    advanceTurn(state);
  }
  const updated = await saveRoomState(room, state);
  res.json(DeclareBankruptcyResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/buy", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = BuyPropertyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp || state.turnPhase !== "action") {
    res.status(400).json({ error: "No active player" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  const result = buyCurrentTile(state, currentGp);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  if (isTurnComplete(state)) {
    advanceTurn(state);
  }
  const updated = await saveRoomState(room, state);
  if (currentGp.playerId) await recordBattlePassTaskProgress(currentGp.playerId, "properties");
  res.json(BuyPropertyResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/casino/bet", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = PlaceCasinoBetParams.safeParse(req.params);
  const body = PlaceCasinoBetBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid casino bet" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp) {
    res.status(400).json({ error: "No active player" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  await refreshTempleEffect(currentGp);
  const result = placeCasinoBet(state, currentGp, body.data.color, body.data.amount);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  if (isTurnComplete(state)) {
    advanceTurn(state);
  }

  const updated = await saveRoomState(room, state);
  res.json(PlaceCasinoBetResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/decline", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = DeclinePropertyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp) {
    res.status(400).json({ error: "No active player" });
    return;
  }
  if (state.turnPhase !== "action") {
    res.status(400).json({ error: "No property decision is pending" });
    return;
  }
  if (!canActFor(state, currentGp, player)) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }

  const result = startAuction(state, currentGp.position);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  if (isTurnComplete(state)) {
    advanceTurn(state);
  }
  const updated = await saveRoomState(room, state);
  res.json(DeclinePropertyResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/auction/bid", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = PlaceAuctionBidParams.safeParse(req.params);
  const body = PlaceAuctionBidBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid bid payload" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const bidder =
    state.players.find((p) => p.playerId === player.id) ??
    (player.role === "admin" ? state.players.find((p) => p.id === state.currentTurnGamePlayerId) : undefined);
  if (!bidder) {
    res.status(400).json({ error: "Player is not in this room" });
    return;
  }

  const result = placeBid(state, bidder, body.data.amount);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  res.json(PlaceAuctionBidResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/auction/resolve", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);
  const params = ResolveAuctionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const auctionWinnerId = state.activeAuction?.highestBidderId ?? null;
  const result = resolveActiveAuction(state);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  const auctionWinner = auctionWinnerId === null ? null : state.players.find((candidate) => candidate.id === auctionWinnerId);
  if (auctionWinner?.playerId) await recordBattlePassTaskProgress(auctionWinner.playerId, "properties");
  res.json(ResolveAuctionResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/build", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = BuildHouseParams.safeParse(req.params);
  const body = BuildHouseBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const gp = state.players.find((p) => p.playerId === player.id);
  if (!gp) {
    res.status(403).json({ error: "Player not in room" });
    return;
  }

  const result = buildHouseOnTile(state, gp, body.data.tileIndex);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  if (gp.playerId) await recordBattlePassTaskProgress(gp.playerId, "buildings");
  res.json(BuildHouseResponse.parse(await buildGameStatePayload(updated)));
});

router.patch("/rooms/:roomId/economy", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = UpdateRoomEconomyParams.safeParse(req.params);
  const body = UpdateRoomEconomyBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid economy update" });
    return;
  }
  if (player.role !== "admin") {
    res.status(403).json({ error: "Only an admin can manage room economy" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  if (room.status === "finished") {
    res.status(400).json({ error: "Finished rooms cannot be changed" });
    return;
  }

  const updates = body.data;
  const hasUpdate =
    updates.playerCash !== undefined ||
    updates.tileEconomy !== undefined ||
    updates.startingCash !== undefined ||
    updates.creditLimit !== undefined ||
    updates.nextRoll !== undefined;
  if (!hasUpdate) {
    res.status(400).json({ error: "Choose at least one economy value to update" });
    return;
  }
  if (updates.startingCash !== undefined && room.status !== "waiting") {
    res.status(400).json({ error: "Starting cash can only change before the match starts" });
    return;
  }

  const state = structuredClone(room.stateJson);
  if (updates.playerCash) {
    const target = state.players.find((candidate) => candidate.id === updates.playerCash!.gamePlayerId);
    if (!target) {
      res.status(404).json({ error: "Player not found in room" });
      return;
    }
    target.cash = updates.playerCash.cash;
    if (target.cash > 0) target.isBankrupt = false;
  }

  if (updates.tileEconomy) {
    const { tileIndex, price, baseRent, houseCost } = updates.tileEconomy;
    const target = state.board[tileIndex];
    if (!target || !["property", "railroad", "utility", "tax"].includes(target.type)) {
      res.status(400).json({ error: "Only properties, services, and tax tiles can be edited" });
      return;
    }
    if (price === undefined && baseRent === undefined && houseCost === undefined) {
      res.status(400).json({ error: "Provide at least one tile value" });
      return;
    }
    if (target.type === "tax" && (baseRent !== undefined || houseCost !== undefined)) {
      res.status(400).json({ error: "Tax tiles only support changing the tax amount" });
      return;
    }

    if (price !== undefined) {
      target.price = price;
    }
    if (baseRent !== undefined) {
      target.baseRent = baseRent;
    }
    if (houseCost !== undefined) {
      target.houseCost = houseCost;
    }
  }

  if (updates.nextRoll !== undefined) {
    if (updates.nextRoll === null) {
      delete state.nextRollOverride;
    } else {
      const target = state.players.find((candidate) => candidate.id === updates.nextRoll!.gamePlayerId);
      if (!target || target.isBankrupt) {
        res.status(400).json({ error: "Choose an active player in this room" });
        return;
      }
      state.nextRollOverride = {
        gamePlayerId: target.id,
        total: updates.nextRoll.total,
      };
    }
  }

  if (updates.startingCash !== undefined) {
    for (const gamePlayer of state.players) {
      gamePlayer.cash = updates.startingCash;
      gamePlayer.debt = 0;
      gamePlayer.loanInterestDue = 0;
      gamePlayer.isBankrupt = false;
    }
  }

  const roomEconomy: Partial<Pick<RoomRow, "startingCash" | "creditLimit">> = {};
  if (updates.startingCash !== undefined) roomEconomy.startingCash = updates.startingCash;
  if (updates.creditLimit !== undefined) {
    roomEconomy.creditLimit = updates.creditLimit;
  }

  const updated = await saveRoomState(room, state, roomEconomy);
  res.json(UpdateRoomEconomyResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/mortgage", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = ToggleMortgageParams.safeParse(req.params);
  const body = ToggleMortgageBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const gp =
    state.players.find((p) => p.playerId === player.id) ??
    (player.role === "admin" ? state.players.find((p) => p.id === state.currentTurnGamePlayerId) : undefined);
  if (!gp) {
    res.status(400).json({ error: "Player not in room" });
    return;
  }

  const result = toggleMortgageTile(state, gp, body.data.tileIndex);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  res.json(ToggleMortgageResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/loan/take", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = TakeBankLoanParams.safeParse(req.params);
  const body = TakeBankLoanBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid loan amount" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const gp =
    state.players.find((p) => p.playerId === player.id) ??
    (player.role === "admin" ? state.players.find((p) => p.id === state.currentTurnGamePlayerId) : undefined);
  if (!gp) {
    res.status(400).json({ error: "Player not in room" });
    return;
  }

  const result = takeLoan(state, gp, body.data.amount, room.creditLimit);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  res.json(TakeBankLoanResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/loan/repay", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = RepayBankLoanParams.safeParse(req.params);
  const body = RepayBankLoanBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid repayment amount" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const gp =
    state.players.find((p) => p.playerId === player.id) ??
    (player.role === "admin" ? state.players.find((p) => p.id === state.currentTurnGamePlayerId) : undefined);
  if (!gp) {
    res.status(400).json({ error: "Player not in room" });
    return;
  }

  const result = repayLoan(state, gp, body.data.amount);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  res.json(RepayBankLoanResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/trades", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = CreateTradeOfferParams.safeParse(req.params);
  const body = CreateTradeOfferBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid trade offer" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const fromP =
    state.players.find((p) => p.playerId === player.id) ??
    (player.role === "admin" ? state.players.find((p) => p.id === state.currentTurnGamePlayerId) : undefined);
  const toP = state.players.find((p) => p.id === body.data.toGamePlayerId);
  if (!fromP || !toP) {
    res.status(400).json({ error: "Trade participant not found" });
    return;
  }

  const result = proposeTrade(
    state,
    fromP,
    toP,
    body.data.offerCash,
    body.data.offerTileIndices,
    body.data.requestCash,
    body.data.requestTileIndices,
  );
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  res.json(CreateTradeOfferResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/trades/:tradeId/respond", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = RespondTradeOfferParams.safeParse(req.params);
  const body = RespondTradeOfferBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid trade response" });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const gp = state.players.find((p) => p.playerId === player.id);
  if (!gp) {
    res.status(400).json({ error: "Player not in room" });
    return;
  }

  const tradeOffer = state.pendingTrades.find((trade) => trade.id === params.data.tradeId && trade.status === "pending");
  const result = respondTrade(state, params.data.tradeId, gp.id, body.data.accept);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const updated = await saveRoomState(room, state);
  if (body.data.accept && tradeOffer) {
    const participants = [tradeOffer.fromGamePlayerId, tradeOffer.toGamePlayerId]
      .map((gamePlayerId) => state.players.find((candidate) => candidate.id === gamePlayerId)?.playerId)
      .filter((playerId): playerId is number => playerId !== null && playerId !== undefined);
    await Promise.all(participants.map((playerId) => recordBattlePassTaskProgress(playerId, "trades")));
  }
  res.json(RespondTradeOfferResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/end-turn", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = EndTurnParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const state = structuredClone(room.stateJson);
  const currentGp = state.players.find((p) => p.id === state.currentTurnGamePlayerId);
  if (!currentGp || (!canActFor(state, currentGp, player))) {
    res.status(403).json({ error: "It is not your turn" });
    return;
  }
  const currentTile = state.board[currentGp.position];
  const maySkipAction =
    currentTile?.type === "casino" ||
    (["property", "railroad", "utility"].includes(currentTile?.type ?? "") &&
      currentTile?.ownerPlayerId === null);
  if (state.turnPhase !== "action" || !maySkipAction) {
    res.status(400).json({ error: "There is no pending action to skip" });
    return;
  }

  advanceTurn(state);

  const updated = await saveRoomState(room, state);
  res.json(EndTurnResponse.parse(await buildGameStatePayload(updated)));
});

router.post("/rooms/:roomId/surrender", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = SurrenderRoomParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  const gp = room.stateJson.players.find((p) => p.playerId === player.id);
  if (room.status === "finished" || !gp || gp.isBankrupt) {
    res.status(409).json({ error: "Ви вже не берете участі в цій партії" });
    return;
  }
  const result = await removePlayerFromRoom(room, player.id, room.status === "waiting" ? "покидає стіл" : "здається 🏳️");
  if (result === "not_in_room") {
    res.status(409).json({ error: "Ви вже не берете участі в цій партії" });
    return;
  }
  // The save above already ended the match if only bots are left.
  const [updated] = await db.select().from(roomsTable).where(eq(roomsTable.id, room.id));
  notifyRoomChanged(room.id);
  res.json(SurrenderRoomResponse.parse(await buildGameStatePayload(updated!)));
});

router.post("/rooms/:roomId/album", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = SetRoomAlbumParams.safeParse(req.params);
  const body = SetRoomAlbumBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid album" });
    return;
  }
  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  if (room.hostPlayerId !== player.id) {
    res.status(403).json({ error: "Змінити плейлист може лише господар столу" });
    return;
  }
  if (room.status === "finished") {
    res.status(409).json({ error: "Партію вже завершено" });
    return;
  }
  const checked = checkAlbumRequest(player, body.data.musicAlbumUrl, body.data.musicShared ?? false);
  if ("error" in checked) {
    res.status(checked.status).json({ error: checked.error });
    return;
  }
  // Own columns only, so a game move saved at the same moment cannot undo the change.
  // The shared position starts over: the host's player reports the new one.
  const [updated] = await db
    .update(roomsTable)
    .set({ musicAlbum: checked.album, musicNow: null })
    .where(eq(roomsTable.id, room.id))
    .returning();
  notifyRoomChanged(room.id);
  res.json(SetRoomAlbumResponse.parse(await buildGameStatePayload(updated!)));
});

router.post("/rooms/:roomId/music", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const params = SetRoomMusicParams.safeParse(req.params);
  const body = SetRoomMusicBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid music state" });
    return;
  }
  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, params.data.roomId));
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  if (!roomAlbum(room)?.shared) {
    res.status(409).json({ error: "This room has no shared album" });
    return;
  }
  if (room.hostPlayerId !== player.id) {
    res.status(403).json({ error: "Only the host leads the shared music" });
    return;
  }
  const musicNow: StoredMusicNow = { ...body.data, updatedAt: new Date().toISOString() };
  // Only this column changes, so concurrent game moves (which rewrite stateJson) never undo it.
  await db.update(roomsTable).set({ musicNow }).where(eq(roomsTable.id, room.id));
  notifyRoomChanged(room.id);
  res.json(SetRoomMusicResponse.parse(serializeMusicNow(musicNow)));
});

router.post("/rooms/:roomId/chat", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  if (player.isMuted) {
    res.status(403).json({ error: "You are muted by a moderator" });
    return;
  }
  if (player.isBanned) {
    res.status(403).json({ error: "Your account is banned" });
    return;
  }

  const params = SendChatMessageParams.safeParse(req.params);
  const body = SendChatMessageBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid message" });
    return;
  }

  const [msg] = await db
    .insert(roomChatMessagesTable)
    .values({
      roomId: params.data.roomId,
      playerId: player.id,
      username: player.username,
      isVip: hasActiveVip(player),
      role: player.role,
      text: body.data.text.trim(),
    })
    .returning();
  notifyRoomChanged(params.data.roomId);

  res.status(201).json(
    SendChatMessageResponse.parse({
      id: msg.id,
      roomId: msg.roomId,
      playerId: msg.playerId,
      username: msg.username,
      isVip: msg.isVip,
      role: msg.role as "player" | "moderator" | "admin",
      text: msg.text,
      isDeleted: msg.isDeleted,
      createdAt: msg.createdAt.toISOString(),
    }),
  );
});

export type RoomRemovalResult = "removed" | "room_closed" | "not_in_room";

/**
 * Admin tools: takes a real player out of one room.
 * - Waiting room: their seat is freed; if they were the host, the room is closed.
 * - Match in progress: they leave the match (assets back to the bank) and play goes on.
 */
export async function removePlayerFromRoom(room: RoomRow, playerId: number, reason: string): Promise<RoomRemovalResult> {
  if (room.status === "finished") return "not_in_room";
  const state = structuredClone(room.stateJson);
  const gp = state.players.find((p) => p.playerId === playerId);
  if (!gp) return "not_in_room";

  if (room.status === "waiting") {
    if (room.hostPlayerId === playerId) {
      state.turnPhase = "finished";
      addLog(state, "system", `Стіл закрито: ${reason}`);
      await db
        .update(roomsTable)
        .set({ status: "finished", stateJson: state, finishedAt: new Date() })
        .where(eq(roomsTable.id, room.id));
      notifyRoomChanged(room.id);
      return "room_closed";
    }
    state.players = state.players.filter((p) => p.id !== gp.id);
    addLog(state, "system", `${gp.username}: ${reason}`);
    await saveRoomState(room, state);
    return "removed";
  }

  if (!removePlayerFromMatch(state, gp.id, reason)) return "not_in_room";
  await saveRoomState(room, state);
  return "removed";
}

/** Admin tools: shows a renamed player's new nickname in the rooms they are still in. */
export async function renamePlayerInRooms(playerId: number, username: string): Promise<void> {
  const rooms = await db.select().from(roomsTable).where(ne(roomsTable.status, "finished"));
  for (const room of rooms) {
    const state = structuredClone(room.stateJson);
    const gp = state.players.find((p) => p.playerId === playerId);
    if (!gp) continue;
    gp.username = username;
    if (room.hostPlayerId === playerId) {
      await db.update(roomsTable).set({ hostUsername: username }).where(eq(roomsTable.id, room.id));
    }
    await saveRoomState({ ...room, hostUsername: room.hostPlayerId === playerId ? username : room.hostUsername }, state);
  }
}

export default router;

type TempleEffect = NonNullable<StoredGamePlayer["templeEffect"]>;

function templeEffectOf(row: { templeEffect: string | null; templeEffectUntil: Date | null }): TempleEffect | null {
  if ((row.templeEffect !== "blessing" && row.templeEffect !== "curse") || !row.templeEffectUntil) return null;
  if (row.templeEffectUntil.getTime() <= Date.now()) return null;
  return { kind: row.templeEffect, until: row.templeEffectUntil.toISOString() };
}

/** Copies the player's current temple blessing/curse onto their seat before a payout can happen. */
async function refreshTempleEffect(gp: StoredGamePlayer): Promise<void> {
  if (!gp.playerId || gp.isBot) return;
  const [row] = await db
    .select({ templeEffect: playersTable.templeEffect, templeEffectUntil: playersTable.templeEffectUntil })
    .from(playersTable)
    .where(eq(playersTable.id, gp.playerId));
  gp.templeEffect = row ? templeEffectOf(row) : null;
}

/** After a temple offering, the new effect applies at once in every table the player sits at. */
export async function setTempleEffectInRooms(playerId: number, effect: TempleEffect | null): Promise<void> {
  const rooms = await db.select().from(roomsTable).where(ne(roomsTable.status, "finished"));
  for (const room of rooms) {
    const state = structuredClone(room.stateJson);
    const gp = state.players.find((p) => p.playerId === playerId);
    if (!gp) continue;
    gp.templeEffect = effect;
    await saveRoomState(room, state);
  }
}

export const TOURNAMENT_BOTS = ["Майстер Леон", "Майстриня Віра", "Майстер Орест"];

/** Starts a weekly tournament match: the player against three strong bots, standard rules. */
export async function createTournamentRoom(
  player: typeof playersTable.$inferSelect,
  week: string,
  prize: number,
): Promise<RoomRow> {
  const startingCash = 2000000;
  const now = new Date().toISOString();
  const seat = (id: number, overrides: Partial<StoredGamePlayer>): StoredGamePlayer => ({
    id,
    playerId: null,
    username: "",
    isBot: true,
    color: PLAYER_COLORS[(id - 1) % PLAYER_COLORS.length],
    position: 0,
    cash: startingCash,
    debt: 0,
    loanInterestDue: 0,
    inJail: false,
    jailTurns: 0,
    isBankrupt: false,
    isVip: false,
    activeTitle: "tycoon",
    tokenSkin: "classic_gold",
    diceSkin: "ivory_classic",
    skipNextTurn: false,
    moveBackwardNextTurn: false,
    moveBackwardOnNextMove: false,
    ...overrides,
  });
  const players: StoredGamePlayer[] = [
    seat(1, {
      playerId: player.id,
      username: player.username,
      isBot: false,
      isVip: hasActiveVip(player),
      activeTitle: player.activeTitle,
      tokenSkin: player.equippedTokenSkin,
      diceSkin: player.equippedDiceSkin,
      nicknameEffect: player.equippedNicknameEffect,
      avatarEffect: player.equippedAvatarEffect,
      avatarFrame: player.equippedAvatarFrame,
      avatar: player.equippedAvatar,
    }),
    ...TOURNAMENT_BOTS.map((name, i) => seat(i + 2, { username: name, botLevel: "strong" })),
  ];
  const name = `Турнір · ${player.username}`.slice(0, 40);
  const state: StoredRoomState = {
    players,
    board: createInitialBoard(),
    jackpotPool: 0,
    currentTurnGamePlayerId: 1,
    turnPhase: "roll",
    lastDice: [],
    turnNumber: 1,
    turnStartedAt: now,
    matchStartedAt: now,
    winnerGamePlayerId: null,
    activeAuction: null,
    pendingTrades: [],
    tournament: { week, prize },
    recentEvents: [{
      id: 1,
      type: "system",
      text: `Тижневий турнір стартував! ${player.username} проти трьох майстрів. Перемога приносить ${prize.toLocaleString("uk-UA")} монет.`,
      createdAt: now,
    }],
    nextLogId: 2,
    nextTradeId: 1,
  };
  const [created] = await db
    .insert(roomsTable)
    .values({
      name,
      hostPlayerId: player.id,
      hostUsername: player.username,
      status: "playing",
      maxPlayers: 4,
      // Private so it stays out of the open lobby: it is one player's run, not a table to join.
      isPrivate: true,
      password: null,
      isRanked: false,
      roomMode: "classic",
      startingCash,
      creditLimit: 1000000,
      turnTimerSec: 60,
      stateJson: state,
    })
    .returning();
  return created!;
}
