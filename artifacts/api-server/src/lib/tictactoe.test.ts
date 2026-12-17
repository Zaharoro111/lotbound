import { test, describe } from "node:test";
import assert from "node:assert/strict";
import type { TttPlayer } from "@workspace/db";
import { botMove, newTttState, playMove, playerOn, startTournament, tickTournament, winningLine, TTT_TURN_SECONDS } from "./tictactoe";

const person = (n: number, isBot = false): TttPlayer => ({ id: isBot ? `bot${n}` : `p${n}`, playerId: isBot ? null : n, name: `P${n}`, avatar: "none", isBot });

describe("tic-tac-toe tournament", () => {
  test("six bots: three games, then one game and a bye, then the final, and one champion", () => {
    const s = newTttState(person(1, true));
    for (let i = 2; i <= 6; i++) s.players.push(person(i, true));
    const t0 = new Date("2026-01-01T00:00:00Z");
    assert.equal(startTournament(s, t0).ok, true);
    assert.equal(s.matches.filter((m) => m.round === 1).length, 3);
    tickTournament(s, new Date(t0.getTime() + 24 * 3600_000));
    assert.equal(s.status, "finished");
    assert.ok(s.champion);
    assert.equal(s.matches.filter((m) => m.round === 2).length, 1);
    assert.equal(s.byes.filter((b) => b.round === 2).length, 1);
    assert.equal(s.matches.filter((m) => m.round === 3).length, 1);
    const final = s.matches.find((m) => m.round === 3)!;
    assert.equal(final.winner, s.champion);
  });

  test("only the player on turn may move, a win ends the match, a draw is replayed with sides swapped", () => {
    const s = newTttState(person(1));
    s.players.push(person(2));
    startTournament(s);
    const m = s.matches[0];
    const x = playerOn(m, "X");
    const o = playerOn(m, "O");
    assert.equal(playMove(s, m.id, o, 0).ok, false);
    // A draw: X O X / X O O / O X X
    for (const [who, cell] of [[x, 0], [o, 1], [x, 2], [o, 4], [x, 3], [o, 5], [x, 7], [o, 6], [x, 8]] as const) {
      assert.equal(playMove(s, m.id, who, cell).ok, true, `move ${cell}`);
    }
    assert.equal(m.draws, 1);
    assert.equal(m.board.every((c) => c === ""), true);
    assert.equal(playerOn(m, "X"), o);
    // The new crosses player wins the top row.
    for (const [who, cell] of [[o, 0], [x, 3], [o, 1], [x, 4], [o, 2]] as const) playMove(s, m.id, who, cell);
    assert.equal(m.winner, o);
    assert.deepEqual(m.winLine, [0, 1, 2]);
    assert.equal(s.status, "finished");
    assert.equal(s.champion, o);
  });

  test("a player out of time gets a random move", () => {
    const s = newTttState(person(1));
    s.players.push(person(2));
    const t0 = new Date("2026-01-01T00:00:00Z");
    startTournament(s, t0);
    const m = s.matches[0];
    tickTournament(s, new Date(t0.getTime() + (TTT_TURN_SECONDS - 1) * 1000));
    assert.equal(m.board.filter(Boolean).length, 0);
    tickTournament(s, new Date(t0.getTime() + TTT_TURN_SECONDS * 1000 + 10));
    assert.equal(m.board.filter(Boolean).length, 1);
  });

  test("bots take a winning cell", () => {
    for (let i = 0; i < 20; i++) assert.equal(botMove(["X", "X", "", "O", "O", "", "", "", ""], "X"), 2);
    assert.deepEqual(winningLine(["O", "", "", "", "O", "", "", "", "O"]), [0, 4, 8]);
  });
});
