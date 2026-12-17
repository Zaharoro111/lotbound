import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, tttLobbiesTable, type PlayerRow, type TttLobbyRow, type TttState } from "@workspace/db";
import { getActivePlayer } from "../lib/session";
import {
  TTT_MAX_PLAYERS,
  newTttState,
  playMove,
  startTournament,
  tickTournament,
} from "../lib/tictactoe";

const router: IRouter = Router();

/** Lobbies nobody touched for this long are closed. */
const STALE_MS = 2 * 60 * 60 * 1000;
const BOT_NAMES = ["Бот Хрестик", "Бот Нулик", "Бот Тактик", "Бот Гросмейстер", "Бот Котик", "Бот Ромб"];

const meId = (player: PlayerRow) => `p${player.id}`;

function payload(row: TttLobbyRow) {
  return { id: row.id, name: row.name, hostPlayerId: row.hostPlayerId, status: row.state.status, state: row.state, serverTime: new Date().toISOString() };
}

/** Reads a lobby under a row lock, lets `change` edit its state, saves it. */
async function withLobby(
  id: number,
  change: (state: TttState, row: TttLobbyRow) => { ok: boolean; error?: string; status?: number },
): Promise<{ ok: true; row: TttLobbyRow } | { ok: false; error: string; status: number }> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(tttLobbiesTable).where(eq(tttLobbiesTable.id, id)).for("update");
    if (!row) return { ok: false as const, error: "Лобі не знайдено", status: 404 };
    const state = structuredClone(row.state);
    tickTournament(state);
    const result = change(state, row);
    if (!result.ok) {
      // Nothing is saved; due bot moves are applied on the next read.
      return { ok: false as const, error: result.error ?? "Помилка", status: result.status ?? 400 };
    }
    const [saved] = await tx
      .update(tttLobbiesTable)
      .set({ state, status: state.status, updatedAt: new Date() })
      .where(eq(tttLobbiesTable.id, id))
      .returning();
    return { ok: true as const, row: saved };
  });
}

async function respond(res: Response, result: Awaited<ReturnType<typeof withLobby>>): Promise<void> {
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(payload(result.row));
}

const lobbyId = (req: Request) => Number(req.params.id);

router.get("/ttt/lobbies", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  await db.delete(tttLobbiesTable).where(lt(tttLobbiesTable.updatedAt, new Date(Date.now() - STALE_MS)));
  const rows = await db
    .select()
    .from(tttLobbiesTable)
    .where(inArray(tttLobbiesTable.status, ["waiting", "playing"]))
    .orderBy(desc(tttLobbiesTable.updatedAt))
    .limit(30);
  res.json({
    lobbies: rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.state.status,
      players: row.state.players.map((p) => ({ name: p.name, avatar: p.avatar, isBot: p.isBot })),
      mine: row.state.players.some((p) => p.id === meId(player)),
    })),
    maxPlayers: TTT_MAX_PLAYERS,
  });
});

router.post("/ttt/lobbies", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const name = String(req.body?.name ?? "").trim().slice(0, 40) || `Хрестики-нулики · ${player.username}`;
  const state = newTttState({ id: meId(player), playerId: player.id, name: player.username, avatar: player.equippedAvatar, isBot: false });
  const [row] = await db.insert(tttLobbiesTable).values({ name, hostPlayerId: player.id, status: "waiting", state }).returning();
  res.json(payload(row));
});

router.get("/ttt/lobbies/:id", async (req, res): Promise<void> => {
  await getActivePlayer(req, res);
  const id = lobbyId(req);
  const [row] = await db.select().from(tttLobbiesTable).where(eq(tttLobbiesTable.id, id));
  if (!row) {
    res.status(404).json({ error: "Лобі не знайдено" });
    return;
  }
  const preview = structuredClone(row.state);
  if (tickTournament(preview)) {
    // Something is due (a bot move or a timeout): apply it under the lock.
    await respond(res, await withLobby(id, () => ({ ok: true })));
    return;
  }
  res.json(payload(row));
});

router.post("/ttt/lobbies/:id/join", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  await respond(res, await withLobby(lobbyId(req), (state) => {
    if (state.players.some((p) => p.id === meId(player))) return { ok: true };
    if (state.status !== "waiting") return { ok: false, error: "Турнір уже почався" };
    if (state.players.length >= TTT_MAX_PLAYERS) return { ok: false, error: "У лобі вже 6 гравців" };
    state.players.push({ id: meId(player), playerId: player.id, name: player.username, avatar: player.equippedAvatar, isBot: false });
    return { ok: true };
  }));
});

router.post("/ttt/lobbies/:id/bot", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  await respond(res, await withLobby(lobbyId(req), (state, row) => {
    if (row.hostPlayerId !== player.id) return { ok: false, error: "Ботів додає лише господар лобі", status: 403 };
    if (state.status !== "waiting") return { ok: false, error: "Турнір уже почався" };
    if (state.players.length >= TTT_MAX_PLAYERS) return { ok: false, error: "У лобі вже 6 гравців" };
    const n = state.nextBotId++;
    state.players.push({ id: `bot${n}`, playerId: null, name: BOT_NAMES[(n - 1) % BOT_NAMES.length], avatar: "none", isBot: true });
    return { ok: true };
  }));
});

router.post("/ttt/lobbies/:id/kick", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const target = String(req.body?.playerId ?? "");
  await respond(res, await withLobby(lobbyId(req), (state, row) => {
    if (row.hostPlayerId !== player.id) return { ok: false, error: "Лише господар лобі", status: 403 };
    if (state.status !== "waiting") return { ok: false, error: "Турнір уже почався" };
    if (target === meId(player)) return { ok: false, error: "Господаря не можна прибрати" };
    state.players = state.players.filter((p) => p.id !== target);
    return { ok: true };
  }));
});

router.post("/ttt/lobbies/:id/leave", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const id = lobbyId(req);
  const [row] = await db.select().from(tttLobbiesTable).where(eq(tttLobbiesTable.id, id));
  if (row && row.hostPlayerId === player.id && row.state.status === "waiting") {
    // The host leaving a lobby that has not started closes it.
    await db.delete(tttLobbiesTable).where(and(eq(tttLobbiesTable.id, id), eq(tttLobbiesTable.status, "waiting")));
    res.json({ closed: true });
    return;
  }
  await respond(res, await withLobby(id, (state) => {
    if (state.status !== "waiting") return { ok: false, error: "Під час турніру вийти не можна: ваші ходи зроблять випадково" };
    state.players = state.players.filter((p) => p.id !== meId(player));
    return { ok: true };
  }));
});

router.post("/ttt/lobbies/:id/start", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  await respond(res, await withLobby(lobbyId(req), (state, row) => {
    if (row.hostPlayerId !== player.id) return { ok: false, error: "Почати може лише господар лобі", status: 403 };
    return startTournament(state);
  }));
});

router.post("/ttt/lobbies/:id/move", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const matchId = Number(req.body?.matchId);
  const cell = Number(req.body?.cell);
  await respond(res, await withLobby(lobbyId(req), (state) => playMove(state, matchId, meId(player), cell)));
});

export default router;
