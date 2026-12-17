import { randomInt } from "node:crypto";
import type { TttCell, TttMark, TttMatch, TttPlayer, TttState } from "@workspace/db";

/**
 * Tic-tac-toe tournament for 2–6 players.
 *
 * Every round pairs the players still in: each pair plays its own 1-vs-1 game at the same time.
 * With an odd number one player goes straight to the next round (a bye, never twice in a row
 * when it can be avoided). A drawn game is replayed with the other player on crosses, until
 * someone wins. Winners meet in the next round; the last one standing is the champion.
 * So 6 players play three games, then the three winners play one game plus a bye, then the final.
 */
export const TTT_MAX_PLAYERS = 6;
export const TTT_MIN_PLAYERS = 2;
/** A player who does not move in time gets a random move. */
export const TTT_TURN_SECONDS = 20;
/** Bots think a little before moving, so their moves can be seen. */
export const TTT_BOT_DELAY_MS = 900;

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function newTttState(host: TttPlayer): TttState {
  return { status: "waiting", players: [host], round: 0, matches: [], byes: [], champion: null, nextMatchId: 1, nextBotId: 1 };
}

export function winningLine(board: TttCell[]): number[] | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return line;
  }
  return null;
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Who plays the current game of a match on crosses / noughts, and whose move it is. */
export function playerOn(match: TttMatch, mark: TttMark): string {
  return mark === "X" ? match.x : match.x === match.a ? match.b : match.a;
}

function startRound(state: TttState, alive: string[], now: Date): void {
  state.round += 1;
  let order = shuffle(alive);
  if (order.length % 2 === 1) {
    // Give the bye to someone who did not just have one.
    const lastBye = state.byes.at(-1)?.player;
    const pick = order.findIndex((id) => id !== lastBye);
    const [bye] = order.splice(pick === -1 ? 0 : pick, 1);
    state.byes.push({ round: state.round, player: bye });
    order = order.filter((id) => id !== bye);
  }
  for (let i = 0; i + 1 < order.length; i += 2) {
    const a = order[i];
    const b = order[i + 1];
    state.matches.push({
      id: state.nextMatchId++,
      round: state.round,
      a,
      b,
      x: randomInt(2) === 0 ? a : b,
      board: Array<TttCell>(9).fill(""),
      turn: "X",
      draws: 0,
      winner: null,
      winLine: null,
      turnStartedAt: now.toISOString(),
    });
  }
}

/** Starts the tournament: needs 2–6 players. */
export function startTournament(state: TttState, now = new Date()): { ok: boolean; error?: string } {
  if (state.status !== "waiting") return { ok: false, error: "Турнір уже почався" };
  if (state.players.length < TTT_MIN_PLAYERS) return { ok: false, error: "Потрібно щонайменше 2 гравці" };
  state.status = "playing";
  startRound(state, state.players.map((p) => p.id), now);
  return { ok: true };
}

/** When every game of the round has a winner: the next round, or the champion. */
function advanceIfRoundOver(state: TttState, now: Date): void {
  const current = state.matches.filter((m) => m.round === state.round);
  if (current.some((m) => !m.winner)) return;
  const alive = [
    ...current.map((m) => m.winner!),
    ...state.byes.filter((b) => b.round === state.round).map((b) => b.player),
  ];
  if (alive.length <= 1) {
    state.champion = alive[0] ?? null;
    state.status = "finished";
    return;
  }
  startRound(state, alive, now);
}

/** Puts the mark of whoever's turn it is in a cell. */
export function playMove(state: TttState, matchId: number, playerId: string, cell: number, now = new Date()): { ok: boolean; error?: string } {
  if (state.status !== "playing") return { ok: false, error: "Турнір не йде" };
  const match = state.matches.find((m) => m.id === matchId);
  if (!match || match.winner) return { ok: false, error: "Ця партія вже закінчилася" };
  if (playerOn(match, match.turn) !== playerId) return { ok: false, error: "Зараз не ваш хід" };
  if (!Number.isInteger(cell) || cell < 0 || cell > 8 || match.board[cell]) return { ok: false, error: "Ця клітинка зайнята" };

  match.board[cell] = match.turn;
  const line = winningLine(match.board);
  if (line) {
    match.winLine = line;
    match.winner = playerId;
    advanceIfRoundOver(state, now);
    return { ok: true };
  }
  if (match.board.every(Boolean)) {
    // Draw: a fresh board, the other player starts on crosses.
    match.draws += 1;
    match.board = Array<TttCell>(9).fill("");
    match.x = match.x === match.a ? match.b : match.a;
    match.turn = "X";
  } else {
    match.turn = match.turn === "X" ? "O" : "X";
  }
  match.turnStartedAt = now.toISOString();
  return { ok: true };
}

/** A bot's move: win if it can, block if it must, otherwise a sensible cell — and now and then a slip. */
export function botMove(board: TttCell[], me: TttMark): number {
  const free = board.flatMap((c, i) => (c ? [] : [i]));
  const them: TttMark = me === "X" ? "O" : "X";
  const completes = (mark: TttMark) =>
    free.find((i) => {
      const next = [...board];
      next[i] = mark;
      return winningLine(next) !== null;
    });
  const win = completes(me);
  if (win !== undefined) return win;
  const block = completes(them);
  if (block !== undefined && randomInt(100) < 85) return block;
  if (randomInt(100) < 25) return free[randomInt(free.length)];
  for (const preferred of [4, 0, 2, 6, 8]) if (free.includes(preferred) && randomInt(100) < 70) return preferred;
  return free[randomInt(free.length)];
}

/**
 * Brings the tournament up to date: bots move after a short pause and a player out of time
 * gets a random move. Called whenever the lobby is read or changed. Returns whether anything moved.
 */
export function tickTournament(state: TttState, now = new Date()): boolean {
  let changed = false;
  for (let guard = 0; guard < 200 && state.status === "playing"; guard += 1) {
    let moved = false;
    for (const match of state.matches.filter((m) => m.round === state.round && !m.winner)) {
      const who = playerOn(match, match.turn);
      const player = state.players.find((p) => p.id === who);
      const waited = now.getTime() - Date.parse(match.turnStartedAt);
      if (player?.isBot && waited >= TTT_BOT_DELAY_MS) {
        playMove(state, match.id, who, botMove(match.board, match.turn), new Date(Date.parse(match.turnStartedAt) + TTT_BOT_DELAY_MS));
        moved = true;
      } else if (!player?.isBot && waited >= TTT_TURN_SECONDS * 1000) {
        const free = match.board.flatMap((c, i) => (c ? [] : [i]));
        playMove(state, match.id, who, free[randomInt(free.length)], new Date(Date.parse(match.turnStartedAt) + TTT_TURN_SECONDS * 1000));
        moved = true;
      }
      if (state.status !== "playing") break;
    }
    if (!moved) break;
    changed = true;
  }
  return changed;
}
