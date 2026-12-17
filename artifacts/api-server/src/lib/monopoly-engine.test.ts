import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import type { StoredGamePlayer, StoredRoomState, StoredBoardTile } from "@workspace/db";
import {
  BOARD_SIZE,
  JAIL_VISIT_FEE,
  JAIL_RELEASE_FEE,
  JAIL_FREE_TRIES,
  mustPayJailRelease,
  payJailRelease,
  advanceTurn,
  botTurnDueAt,
  buildHouseOnTile,
  buyCurrentTile,
  calculateNetWorth,
  calculateRent,
  canDeclareBankruptcyForCharge,
  createInitialBoard,
  declarePlayerBankruptcy,
  getPendingLandingCharge,
  isBotTurnPending,
  ownsFullColorGroup,
  payLandingCharge,
  placeBid,
  placeCasinoBet,
  strongBotTileValue,
  templePayout,
  proposeTrade,
  repayLoan,
  resolveActiveAuction,
  respondTrade,
  rollDiceForPlayer,
  runPendingBotTurn,
  startAuction,
  takeLoan,
  toggleMortgageTile,
  BOT_TURN_DELAY_MS,
  MIN_TURN_TIMER_SEC,
  eliminateForTimeout,
  removePlayerFromMatch,
  turnDeadlineAt,
} from "./monopoly-engine";

const START_CASH = 2_000_000;
const CREDIT_LIMIT = 1_000_000;
const JAIL_INDEX = 13;

function player(id: number, overrides: Partial<StoredGamePlayer> = {}): StoredGamePlayer {
  return {
    id,
    playerId: overrides.isBot ? null : 100 + id,
    username: `P${id}`,
    isBot: false,
    color: "#fff",
    position: 0,
    cash: START_CASH,
    debt: 0,
    loanInterestDue: 0,
    inJail: false,
    jailTurns: 0,
    isBankrupt: false,
    isVip: false,
    activeTitle: "",
    tokenSkin: "classic",
    diceSkin: "classic",
    ...overrides,
  };
}

function game(players: StoredGamePlayer[] = [player(1), player(2)]): StoredRoomState {
  return {
    players,
    board: createInitialBoard(),
    jackpotPool: 0,
    currentTurnGamePlayerId: players[0].id,
    turnPhase: "roll",
    lastDice: [1, 2],
    turnNumber: 1,
    turnStartedAt: new Date().toISOString(),
    winnerGamePlayerId: null,
    activeAuction: null,
    pendingTrades: [],
    recentEvents: [],
    nextLogId: 1,
    nextTradeId: 1,
  };
}

/** A colour group with at least two streets, cheapest first. */
function streetGroup(state: StoredRoomState): StoredBoardTile[] {
  const groups = new Map<string, StoredBoardTile[]>();
  for (const t of state.board) {
    if (t.type !== "property") continue;
    groups.set(t.colorGroup, [...(groups.get(t.colorGroup) ?? []), t]);
  }
  const group = [...groups.values()].filter((g) => g.length >= 2 && ownsFullColorGroupCandidate(g)).sort((a, b) => a[0].price - b[0].price)[0];
  assert.ok(group, "board has a buildable colour group");
  return group;
}
function ownsFullColorGroupCandidate(g: StoredBoardTile[]) {
  return !["special", "guild", "railroad", "utility"].includes(g[0].colorGroup);
}

function give(state: StoredRoomState, owner: StoredGamePlayer, tiles: StoredBoardTile[]) {
  for (const t of tiles) state.board[t.index].ownerPlayerId = owner.id;
}

/** Sum of all money in the game (cash, minus debt the bank is owed, plus the jackpot pool). */
function totalCash(state: StoredRoomState) {
  return state.players.reduce((s, p) => s + p.cash, 0) + (state.jackpotPool ?? 0);
}

/** Makes the next roll land exactly `total` (an odd total is never a double). */
function nextRoll(state: StoredRoomState, gp: StoredGamePlayer, total: number) {
  state.nextRollOverride = { gamePlayerId: gp.id, total };
}

describe("board", () => {
  test("has every tile at its own index and unique keys", () => {
    const board = createInitialBoard();
    assert.equal(board.length, BOARD_SIZE);
    board.forEach((t, i) => assert.equal(t.index, i));
    assert.equal(new Set(board.map((t) => t.key)).size, board.length);
    assert.equal(board[0].type, "go");
    assert.equal(board[JAIL_INDEX].type, "jail");
  });

  test("starts with nothing owned, built or mortgaged", () => {
    for (const t of createInitialBoard()) {
      assert.equal(t.ownerPlayerId, null);
      assert.equal(t.houses, 0);
      assert.equal(t.isMortgaged, false);
    }
  });
});

describe("rent", () => {
  test("base rent, double for a full group, ladder with branches", () => {
    const s = game();
    const [a, b] = [s.players[0], s.players[1]];
    const group = streetGroup(s);
    const street = s.board[group[0].index];
    give(s, a, [group[0]]);
    assert.equal(calculateRent(s.board, street, 7), street.baseRent);

    give(s, a, group);
    assert.ok(ownsFullColorGroup(s.board, a.id, street.colorGroup));
    assert.equal(calculateRent(s.board, street, 7), street.baseRent * 2);

    const ladder = [5, 15, 45, 90, 135];
    for (let level = 1; level <= 5; level++) {
      street.houses = level;
      assert.equal(calculateRent(s.board, street, 7), street.baseRent * ladder[level - 1]);
    }
    assert.notEqual(b.id, a.id);
  });

  test("no rent on a mortgaged tile, and mortgaging breaks the group bonus", () => {
    const s = game();
    const a = s.players[0];
    const group = streetGroup(s);
    give(s, a, group);
    s.board[group[1].index].isMortgaged = true;
    assert.equal(calculateRent(s.board, s.board[group[1].index], 7), 0);
    assert.equal(calculateRent(s.board, s.board[group[0].index], 7), group[0].baseRent);
  });

  test("railroad rent doubles with each one owned", () => {
    const s = game();
    const roads = s.board.filter((t) => t.type === "railroad");
    if (roads.length === 0) return; // this board has no railroads
    give(s, s.players[0], roads);
    assert.equal(calculateRent(s.board, roads[0], 7), 25000 * 2 ** (roads.length - 1));
  });

  test("landing on someone's street asks for rent and paying moves exactly that money", () => {
    const s = game();
    const [owner, visitor] = s.players;
    const street = streetGroup(s)[0];
    give(s, owner, [street]);
    s.currentTurnGamePlayerId = visitor.id;
    visitor.position = street.index - 3;
    nextRoll(s, visitor, 3);
    const before = totalCash(s);
    rollDiceForPlayer(s, visitor);
    assert.equal(visitor.position, street.index);
    const charge = getPendingLandingCharge(s, visitor);
    assert.deepEqual(charge && [charge.type, charge.amount], ["rent", street.baseRent]);

    const visitorCash = visitor.cash;
    assert.equal(payLandingCharge(s, visitor).ok, true);
    assert.equal(visitor.cash, visitorCash - street.baseRent);
    assert.equal(totalCash(s), before, "rent only moves money between players and the jackpot");
    assert.equal(s.turnPhase, "end_turn");
  });

  test("rent that cannot be paid changes nothing", () => {
    const s = game();
    const [owner, visitor] = s.players;
    const street = streetGroup(s)[0];
    give(s, owner, [street]);
    visitor.position = street.index;
    visitor.cash = street.baseRent - 1;
    s.currentTurnGamePlayerId = visitor.id;
    s.turnPhase = "action";
    const ownerCash = owner.cash;
    assert.equal(payLandingCharge(s, visitor).ok, false);
    assert.equal(visitor.cash, street.baseRent - 1);
    assert.equal(owner.cash, ownerCash);
  });

  test("bankruptcy is offered only when cash, credit and mortgages cannot cover the charge", () => {
    const s = game();
    const p = s.players[0];
    p.cash = 0;
    assert.equal(canDeclareBankruptcyForCharge(s, p, CREDIT_LIMIT, CREDIT_LIMIT), false);
    assert.equal(canDeclareBankruptcyForCharge(s, p, CREDIT_LIMIT + 1, CREDIT_LIMIT), true);
  });
});

describe("buying", () => {
  test("buys a free street for its price", () => {
    const s = game();
    const p = s.players[0];
    const street = streetGroup(s)[0];
    p.position = street.index;
    s.turnPhase = "action";
    s.lastDice = [1, 2];
    assert.equal(buyCurrentTile(s, p).ok, true);
    assert.equal(s.board[street.index].ownerPlayerId, p.id);
    assert.equal(p.cash, START_CASH - street.price);
    assert.equal(s.turnPhase, "end_turn");
  });

  test("a double lets the buyer roll again", () => {
    const s = game();
    const p = s.players[0];
    p.position = streetGroup(s)[0].index;
    s.lastDice = [3, 3];
    buyCurrentTile(s, p);
    assert.equal(s.turnPhase, "roll");
  });

  test("cannot buy an owned tile, a non-street, or without the cash", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    give(s, b, [street]);
    a.position = street.index;
    assert.equal(buyCurrentTile(s, a).ok, false);

    a.position = 0;
    assert.equal(buyCurrentTile(s, a).ok, false);

    const other = streetGroup(s)[1];
    a.position = other.index;
    a.cash = other.price - 1;
    assert.equal(buyCurrentTile(s, a).ok, false);
    assert.equal(a.cash, other.price - 1);
    assert.equal(s.board[other.index].ownerPlayerId, null);
  });
});

describe("building", () => {
  let s: StoredRoomState;
  let p: StoredGamePlayer;
  let group: StoredBoardTile[];
  beforeEach(() => {
    s = game();
    p = s.players[0];
    p.cash = 50_000_000;
    group = streetGroup(s);
  });

  test("needs the whole colour group", () => {
    give(s, p, [group[0]]);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
    give(s, p, group);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    assert.equal(s.board[group[0].index].houses, 1);
    assert.equal(p.cash, 50_000_000 - group[0].houseCost);
  });

  test("only one branch per turn, and only on your own turn", () => {
    give(s, p, group);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, false);
    s.turnNumber += 1;
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, true);
    s.turnNumber += 1;
    s.currentTurnGamePlayerId = s.players[1].id;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
  });

  test("a double gives one more branch in the same turn", () => {
    give(s, p, group);
    p.position = 0;
    s.turnPhase = "roll";
    nextRoll(s, p, 2); // 1+1, a double
    rollDiceForPlayer(s, p);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, false);
    s.turnPhase = "roll";
    nextRoll(s, p, 3);
    rollDiceForPlayer(s, p);
    assert.equal(buildHouseOnTile(s, p, group[1].index).ok, true);
    assert.equal(buildHouseOnTile(s, p, group[2]?.index ?? group[0].index).ok, false);
  });

  test("must build evenly and stops at level 5", () => {
    give(s, p, group);
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, true);
    s.turnNumber += 1;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false, "uneven build refused");
    for (const t of group) s.board[t.index].houses = 5;
    s.turnNumber += 1;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
  });

  test("not on a mortgaged street", () => {
    give(s, p, group);
    s.board[group[0].index].isMortgaged = true;
    assert.equal(buildHouseOnTile(s, p, group[0].index).ok, false);
  });
});

describe("mortgage", () => {
  test("pays half the price, buying back costs 55%", () => {
    const s = game();
    const p = s.players[0];
    const street = streetGroup(s)[0];
    give(s, p, [street]);
    assert.equal(toggleMortgageTile(s, p, street.index).ok, true);
    assert.equal(p.cash, START_CASH + Math.floor(street.price * 0.5));
    assert.equal(toggleMortgageTile(s, p, street.index).ok, true);
    assert.equal(p.cash, START_CASH + Math.floor(street.price * 0.5) - Math.ceil(street.price * 0.55));
    assert.equal(s.board[street.index].isMortgaged, false);
  });

  test("not with branches, not someone else's, and buy-back needs the cash", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    give(s, a, [street]);
    assert.equal(toggleMortgageTile(s, b, street.index).ok, false);
    s.board[street.index].houses = 1;
    assert.equal(toggleMortgageTile(s, a, street.index).ok, false);
    s.board[street.index].houses = 0;
    toggleMortgageTile(s, a, street.index);
    a.cash = 0;
    assert.equal(toggleMortgageTile(s, a, street.index).ok, false);
    assert.equal(s.board[street.index].isMortgaged, true, "stays mortgaged when buy-back fails");
  });
});

describe("bank loans", () => {
  test("respects the credit limit and repays", () => {
    const s = game();
    const p = s.players[0];
    assert.equal(takeLoan(s, p, CREDIT_LIMIT, CREDIT_LIMIT).ok, true);
    assert.equal(takeLoan(s, p, 1, CREDIT_LIMIT).ok, false);
    assert.equal(p.debt, CREDIT_LIMIT);
    assert.equal(repayLoan(s, p, 400_000).ok, true);
    assert.equal(p.debt, 600_000);
    assert.equal(p.cash, START_CASH + CREDIT_LIMIT - 400_000);
    assert.equal(repayLoan(s, p, 10_000_000).ok, true, "repaying more than owed repays the rest");
    assert.equal(p.debt, 0);
    assert.equal(repayLoan(s, p, 1).ok, false);
  });

  test("passing Start pays 200 000 and charges 10% interest on debt", () => {
    const s = game();
    const p = s.players[0];
    p.position = BOARD_SIZE - 2;
    p.debt = 500_000;
    nextRoll(s, p, 3);
    rollDiceForPlayer(s, p);
    assert.equal(p.position, 1);
    assert.equal(p.cash, START_CASH + 200_000 - 50_000);
  });
});

describe("auction", () => {
  test("highest bid wins the street and pays for it", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    assert.equal(startAuction(s, street.index).ok, true);
    const start = s.activeAuction!.currentBid;
    assert.equal(placeBid(s, a, start - 1).ok, false, "below the opening bid");
    assert.equal(placeBid(s, a, start).ok, true);
    assert.equal(placeBid(s, b, start + 1).ok, false, "below the minimum raise");
    assert.equal(placeBid(s, b, start + 20_000).ok, true);
    assert.equal(resolveActiveAuction(s).ok, true);
    assert.equal(s.board[street.index].ownerPlayerId, b.id);
    assert.equal(b.cash, START_CASH - start - 20_000);
    assert.equal(a.cash, START_CASH);
    assert.equal(s.activeAuction, null);
  });

  test("a winner who can no longer pay gets nothing", () => {
    const s = game();
    const a = s.players[0];
    const street = streetGroup(s)[0];
    startAuction(s, street.index);
    placeBid(s, a, s.activeAuction!.currentBid);
    a.cash = 0;
    resolveActiveAuction(s);
    assert.equal(s.board[street.index].ownerPlayerId, null);
    assert.equal(a.cash, 0);
  });

  test("cannot auction an owned street", () => {
    const s = game();
    const street = streetGroup(s)[0];
    give(s, s.players[0], [street]);
    assert.equal(startAuction(s, street.index).ok, false);
  });
});

describe("trades", () => {
  test("an accepted trade swaps cash and streets", () => {
    const s = game();
    const [a, b] = s.players;
    const [x, y] = streetGroup(s);
    give(s, a, [x]);
    give(s, b, [y]);
    assert.equal(proposeTrade(s, a, b, 100_000, [x.index], 0, [y.index]).ok, true);
    assert.equal(respondTrade(s, 1, b.id, true).ok, true);
    assert.equal(s.board[x.index].ownerPlayerId, b.id);
    assert.equal(s.board[y.index].ownerPlayerId, a.id);
    assert.equal(a.cash, START_CASH - 100_000);
    assert.equal(b.cash, START_CASH + 100_000);
  });

  test("only the receiver can answer, and a declined trade changes nothing", () => {
    const s = game([player(1), player(2), player(3)]);
    const [a, b, c] = s.players;
    proposeTrade(s, a, b, 100_000, [], 0, []);
    assert.equal(respondTrade(s, 1, c.id, true).ok, false);
    assert.equal(respondTrade(s, 1, b.id, false).ok, true);
    assert.equal(respondTrade(s, 1, b.id, true).ok, false, "already answered");
    assert.equal(a.cash, START_CASH);
  });

  test("cannot offer streets you do not own or cash you do not have", () => {
    const s = game();
    const [a, b] = s.players;
    const street = streetGroup(s)[0];
    assert.equal(proposeTrade(s, a, b, 0, [street.index], 0, []).ok, false);
    assert.equal(proposeTrade(s, a, b, START_CASH + 1, [], 0, []).ok, false);
    assert.equal(proposeTrade(s, a, a, 0, [], 0, []).ok, false);
  });

  test("a stale offer whose street was sold meanwhile is refused and moves no money", () => {
    const s = game([player(1), player(2), player(3)]);
    const [a, b, c] = s.players;
    const street = streetGroup(s)[0];
    give(s, a, [street]);
    // A offers the street to B for 500 000…
    proposeTrade(s, a, b, 0, [street.index], 500_000, []);
    // …then sells the same street to C.
    proposeTrade(s, a, c, 0, [street.index], 100_000, []);
    assert.equal(respondTrade(s, 2, c.id, true).ok, true);
    // B accepting the old offer must not pay for a street A no longer has.
    assert.equal(respondTrade(s, 1, b.id, true).ok, false);
    assert.equal(b.cash, START_CASH);
    assert.equal(a.cash, START_CASH + 100_000);
    assert.equal(s.board[street.index].ownerPlayerId, c.id);
  });
});

describe("jail and special tiles", () => {
  let realRandom: () => number;
  beforeEach(() => {
    realRandom = Math.random;
  });
  afterEach(() => {
    Math.random = realRandom;
  });

  test("a prisoner gets three free tries at a double, then must pay bail", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX;
    p.inJail = true;
    for (let i = 1; i <= JAIL_FREE_TRIES; i++) {
      s.turnPhase = "roll";
      nextRoll(s, p, 7);
      rollDiceForPlayer(s, p);
      assert.equal(p.inJail, true);
      assert.equal(p.position, JAIL_INDEX);
      assert.equal(p.jailTurns, i);
      assert.equal(p.cash, START_CASH);
    }
    assert.equal(mustPayJailRelease(p), true);

    s.turnPhase = "roll";
    assert.equal(payJailRelease(s, p).ok, true);
    assert.equal(p.inJail, false);
    assert.equal(p.cash, START_CASH - JAIL_RELEASE_FEE);
    assert.equal(s.turnPhase, "roll");
  });

  test("bail can be paid early, but not without the cash or outside the roll phase", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX;
    p.inJail = true;
    s.turnPhase = "end_turn";
    assert.equal(payJailRelease(s, p).ok, false);
    s.turnPhase = "roll";
    p.cash = JAIL_RELEASE_FEE - 1;
    assert.equal(payJailRelease(s, p).ok, false);
    assert.equal(p.inJail, true);
    p.cash = JAIL_RELEASE_FEE;
    assert.equal(payJailRelease(s, p).ok, true);
    assert.equal(p.cash, 0);
  });

  test("a double frees a prisoner for free", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX;
    p.inJail = true;
    nextRoll(s, p, 2); // only 1+1
    rollDiceForPlayer(s, p);
    assert.equal(p.inJail, false);
    assert.equal(p.jailTurns, 0);
  });

  test("stopping on the jail tile charges the visit fee", () => {
    const s = game();
    const p = s.players[0];
    p.position = JAIL_INDEX - 5;
    nextRoll(s, p, 5);
    rollDiceForPlayer(s, p);
    assert.equal(p.position, JAIL_INDEX);
    assert.equal(p.cash, START_CASH - JAIL_VISIT_FEE);
  });

  test("“Go to jail” sends the player to jail", () => {
    const s = game();
    const p = s.players[0];
    const goToJail = s.board.find((t) => t.type === "go_to_jail");
    if (!goToJail) return;
    p.position = (goToJail.index - 5 + BOARD_SIZE) % BOARD_SIZE;
    nextRoll(s, p, 5);
    rollDiceForPlayer(s, p);
    assert.equal(p.position, JAIL_INDEX);
    assert.equal(p.inJail, true);
  });
});

describe("bankruptcy and the end of the game", () => {
  test("assets go back to the bank and the last player standing wins", () => {
    const s = game();
    const [a, b] = s.players;
    const group = streetGroup(s);
    give(s, a, group);
    s.board[group[0].index].houses = 2;
    s.board[group[1].index].isMortgaged = true;
    declarePlayerBankruptcy(s, a);
    assert.equal(a.isBankrupt, true);
    assert.equal(a.cash, 0);
    for (const t of group) {
      assert.equal(s.board[t.index].ownerPlayerId, null);
      assert.equal(s.board[t.index].houses, 0);
      assert.equal(s.board[t.index].isMortgaged, false);
    }
    assert.equal(s.winnerGamePlayerId, b.id);
    assert.equal(s.turnPhase, "finished");
  });

  test("net worth counts cash, streets, branches and debt", () => {
    const s = game();
    const p = s.players[0];
    const [x, y] = streetGroup(s);
    give(s, p, [x, y]);
    s.board[x.index].houses = 1;
    s.board[y.index].isMortgaged = true;
    p.debt = 100_000;
    assert.equal(
      calculateNetWorth(s, p),
      START_CASH + x.price + x.houseCost + Math.floor(y.price * 0.5) - 100_000,
    );
  });
});

describe("turn order", () => {
  test("passes the turn in order, skipping bankrupt players", () => {
    const s = game([player(1), player(2), player(3)]);
    s.players[1].isBankrupt = true;
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 3);
    assert.equal(s.turnNumber, 2);
    assert.equal(s.turnPhase, "roll");
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 1);
  });

  test("a player on “Skip” misses exactly one turn", () => {
    const s = game([player(1), player(2), player(3)]);
    s.players[1].skipNextTurn = true;
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 3);
    assert.equal(s.players[1].skipNextTurn, false);
    advanceTurn(s);
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 2);
  });

  test("bots wait their turn and move one at a time", () => {
    const s = game([player(1), player(2, { isBot: true }), player(3, { isBot: true })]);
    advanceTurn(s);
    assert.equal(s.currentTurnGamePlayerId, 2);
    assert.equal(isBotTurnPending(s), true, "the bot has not moved yet");
    const due = botTurnDueAt(s)!;
    assert.equal(due, Date.parse(s.turnStartedAt!) + BOT_TURN_DELAY_MS);

    runPendingBotTurn(s, CREDIT_LIMIT);
    assert.equal(s.currentTurnGamePlayerId, 3, "exactly one bot moved");
    assert.equal(isBotTurnPending(s), true);
    runPendingBotTurn(s, CREDIT_LIMIT);
    assert.equal(s.currentTurnGamePlayerId, 1);
    assert.equal(isBotTurnPending(s), false, "a human's turn is never played by the server");
    runPendingBotTurn(s, CREDIT_LIMIT);
    assert.equal(s.currentTurnGamePlayerId, 1);
  });
});

describe("turn timer", () => {
  test("the deadline is the room's timer counted from the start of the turn", () => {
    const s = game();
    s.turnStartedAt = new Date(1_000_000).toISOString();
    assert.equal(turnDeadlineAt(s, 120), 1_000_000 + 120_000);
    s.turnPhase = "action";
    assert.equal(turnDeadlineAt(s, 120), 1_000_000 + 120_000, "deciding what to do still counts");
    assert.equal(turnDeadlineAt(s, 1), 1_000_000 + MIN_TURN_TIMER_SEC * 1000, "never shorter than the minimum");
  });

  test("a new turn restarts the clock", () => {
    const s = game();
    s.turnStartedAt = new Date(1_000_000).toISOString();
    advanceTurn(s);
    const deadline = turnDeadlineAt(s, 60)!;
    assert.ok(deadline >= Date.now() + 59_000);
  });

  test("no deadline for bots, auctions or a finished game", () => {
    const s = game([player(1, { isBot: true }), player(2)]);
    assert.equal(turnDeadlineAt(s, 60), null, "bots are played by the server");
    s.currentTurnGamePlayerId = 2;
    s.turnPhase = "auction";
    assert.equal(turnDeadlineAt(s, 60), null, "the auction has its own clock");
    s.turnPhase = "end_turn";
    assert.equal(turnDeadlineAt(s, 60), null, "the turn is already over");
    s.turnPhase = "finished";
    assert.equal(turnDeadlineAt(s, 60), null);
  });

  test("running out of time knocks the player out and passes the turn", () => {
    const s = game([player(1), player(2), player(3)]);
    const [late, b] = s.players;
    const street = streetGroup(s)[0];
    give(s, late, [street]);
    s.turnPhase = "event_card_choice";
    s.pendingEventCardChoice = { playerId: late.id, cardKeys: ["a", "b"] };
    eliminateForTimeout(s);
    assert.equal(late.isBankrupt, true);
    assert.equal(late.cash, 0);
    assert.equal(s.board[street.index].ownerPlayerId, null, "their streets go back to the bank");
    assert.equal(s.pendingEventCardChoice, undefined);
    assert.equal(s.currentTurnGamePlayerId, b.id);
    assert.equal(s.turnPhase, "roll");
    assert.equal(s.winnerGamePlayerId, null);
  });

  test("when only one player is left after a timeout, they win", () => {
    const s = game();
    eliminateForTimeout(s);
    assert.equal(s.turnPhase, "finished");
    assert.equal(s.winnerGamePlayerId, s.players[1].id);
  });
});

describe("admin removes a player from a match", () => {
  test("someone else's turn carries on untouched", () => {
    const s = game([player(1), player(2), player(3)]);
    const [current, , gone] = s.players;
    const street = streetGroup(s)[0];
    give(s, gone, [street]);
    s.turnPhase = "action";
    s.pendingTrades.push({ id: 1, fromGamePlayerId: current.id, fromUsername: "P1", toGamePlayerId: gone.id, toUsername: "P3", offerCash: 10, offerTileIndices: [], requestCash: 0, requestTileIndices: [], status: "pending" } as StoredRoomState["pendingTrades"][number]);

    assert.equal(removePlayerFromMatch(s, gone.id, "removed"), true);
    assert.equal(gone.isBankrupt, true);
    assert.equal(s.board[street.index].ownerPlayerId, null, "assets go back to the bank");
    assert.equal(s.currentTurnGamePlayerId, current.id);
    assert.equal(s.turnPhase, "action", "the current player's phase is kept");
    assert.equal(s.pendingTrades[0].status, "declined", "their trades are cancelled");
  });

  test("removing the current player passes the turn on", () => {
    const s = game([player(1), player(2), player(3)]);
    const [current, next] = s.players;
    s.turnPhase = "auction";
    s.activeAuction = { tileIndex: 1, tileKey: "x", currentBid: 10, highestBidderId: next.id, highestBidderName: "P2", minIncrement: 1, endsAt: new Date().toISOString() };
    removePlayerFromMatch(s, current.id, "removed");
    assert.equal(s.currentTurnGamePlayerId, next.id);
    assert.equal(s.turnPhase, "roll");
    assert.equal(s.activeAuction, null);
  });

  test("their bid is withdrawn from someone else's auction", () => {
    const s = game([player(1), player(2), player(3)]);
    const bidder = s.players[2];
    s.turnPhase = "auction";
    s.activeAuction = { tileIndex: 1, tileKey: "x", currentBid: 10, highestBidderId: bidder.id, highestBidderName: "P3", minIncrement: 1, endsAt: new Date().toISOString() };
    removePlayerFromMatch(s, bidder.id, "removed");
    assert.equal(s.turnPhase, "auction");
    assert.equal(s.activeAuction?.highestBidderId, null);
  });

  test("the last player left wins; removing twice does nothing", () => {
    const s = game();
    assert.equal(removePlayerFromMatch(s, 2, "removed"), true);
    assert.equal(s.turnPhase, "finished");
    assert.equal(s.winnerGamePlayerId, 1);
    assert.equal(removePlayerFromMatch(s, 2, "removed"), false);
  });
});

describe("temple blessing and curse", () => {
  const later = () => new Date(Date.now() + 3_600_000).toISOString();

  test("blessing adds 15%, curse takes 15%, nothing otherwise", () => {
    assert.equal(templePayout(player(1, { templeEffect: { kind: "blessing", until: later() } }), 200000).amount, 230000);
    assert.equal(templePayout(player(1, { templeEffect: { kind: "curse", until: later() } }), 200000).amount, 170000);
    assert.equal(templePayout(player(1), 200000).amount, 200000);
  });

  test("an expired effect and bots are not affected", () => {
    const past = new Date(Date.now() - 1000).toISOString();
    assert.equal(templePayout(player(1, { templeEffect: { kind: "blessing", until: past } }), 1000).amount, 1000);
    assert.equal(templePayout(player(1, { isBot: true, templeEffect: { kind: "curse", until: later() } }), 1000).amount, 1000);
  });

  test("a blessed player's casino win is 15% bigger", () => {
    const s = game([player(1, { position: 21, templeEffect: { kind: "blessing", until: later() } }), player(2)]);
    s.turnPhase = "action";
    const gp = s.players[0];
    const before = gp.cash;
    const random = Math.random;
    Math.random = () => 0; // the wheel lands on red
    try {
      assert.equal(placeCasinoBet(s, gp, "red", 100).ok, true);
    } finally {
      Math.random = random;
    }
    assert.equal(gp.cash, before - 100 + 230);
  });
});

describe("long bot games keep the rules intact", () => {
  let realRandom: () => number;
  beforeEach(() => {
    realRandom = Math.random;
  });
  afterEach(() => {
    Math.random = realRandom;
  });

  for (const seed of [1, 7, 42, 1234, 99991]) {
    test(`seed ${seed}: 600 bot turns`, (t) => {
      // Small deterministic PRNG so a failure can be replayed.
      let x = seed;
      Math.random = () => {
        x = (x * 1103515245 + 12345) % 2147483648;
        return x / 2147483648;
      };
      const s = game([1, 2, 3, 4].map((id) => player(id, { isBot: true })));
      s.currentTurnGamePlayerId = 1;
      const isOver = () => (s.turnPhase as string) === "finished";
      let played = 0;
      for (let i = 0; i < 600 && !isOver(); i++) {
        played++;
        const before = s.turnNumber;
        runPendingBotTurn(s, CREDIT_LIMIT);
        const ids = new Set(s.players.map((p) => p.id));
        for (const p of s.players) {
          assert.ok(Number.isSafeInteger(p.cash) && p.cash >= 0, `turn ${i}: ${p.username} cash ${p.cash}`);
          assert.ok(p.debt >= 0 && p.debt <= CREDIT_LIMIT, `turn ${i}: ${p.username} debt ${p.debt}`);
          assert.ok(p.position >= 0 && p.position < BOARD_SIZE);
        }
        for (const t of s.board) {
          assert.ok(t.ownerPlayerId === null || ids.has(t.ownerPlayerId));
          if (t.ownerPlayerId !== null) {
            assert.equal(s.players.find((p) => p.id === t.ownerPlayerId)!.isBankrupt, false, `turn ${i}: bankrupt owner`);
          }
          assert.ok(t.houses >= 0 && t.houses <= 5);
          if (t.houses > 0) assert.equal(t.isMortgaged, false);
        }
        assert.ok((s.jackpotPool ?? 0) >= 0);
        if (!isOver()) {
          assert.ok(s.turnNumber > before, `turn ${i}: the game moved on`);
          const current = s.players.find((p) => p.id === s.currentTurnGamePlayerId);
          assert.ok(current && !current.isBankrupt, `turn ${i}: current player is alive`);
        } else {
          const alive = s.players.filter((p) => !p.isBankrupt);
          assert.equal(alive.length, 1);
          assert.equal(s.winnerGamePlayerId, alive[0].id);
        }
      }
      // A game that ends very early would prove little.
      assert.ok(played >= 100, `only ${played} turns were played`);
      const owned = s.board.filter((t) => t.ownerPlayerId !== null).length;
      const built = s.board.reduce((n, t) => n + t.houses, 0);
      t.diagnostic(`${played} turns, ${owned} tiles owned, ${built} branches, ${isOver() ? "finished" : "still running"}`);
    });
  }
});

describe("tournament bots", () => {
  let realRandom: () => number;
  beforeEach(() => { realRandom = Math.random; });
  afterEach(() => { Math.random = realRandom; });

  test("strong bots beat ordinary bots and keep the rules", (t) => {
    let strongWins = 0;
    let games = 0;
    for (let seed = 1; seed <= 80; seed++) {
      let x = seed * 7919;
      Math.random = () => {
        x = (x * 1103515245 + 12345) % 2147483648;
        return x / 2147483648;
      };
      // Seats alternate so neither side always moves first.
      const strongFirst = seed % 2 === 0;
      const s = game([1, 2, 3, 4].map((id) => player(id, { isBot: true, ...((id % 2 === 0) === strongFirst ? { botLevel: "strong" as const } : {}) })));
      for (let i = 0; i < 1500 && (s.turnPhase as string) !== "finished"; i++) {
        runPendingBotTurn(s, CREDIT_LIMIT);
        for (const p of s.players) {
          assert.ok(Number.isSafeInteger(p.cash) && p.cash >= 0, `seed ${seed} turn ${i}: cash ${p.cash}`);
          assert.ok(p.debt >= 0 && p.debt <= CREDIT_LIMIT, `seed ${seed} turn ${i}: debt ${p.debt}`);
        }
      }
      const leader = [...s.players].sort((a, b) =>
        (s.winnerGamePlayerId === b.id ? 1 : 0) - (s.winnerGamePlayerId === a.id ? 1 : 0) ||
        (b.isBankrupt ? 0 : calculateNetWorth(s, b)) - (a.isBankrupt ? 0 : calculateNetWorth(s, a)))[0];
      games++;
      if (leader.botLevel === "strong") strongWins++;
    }
    t.diagnostic(`strong bots came first in ${strongWins} of ${games} games`);
    assert.ok(strongWins / games > 0.6, `strong bots won only ${strongWins}/${games}`);
  });

  test("a tile that completes a set is worth more to a strong bot", () => {
    const s = game([player(1, { isBot: true, botLevel: "strong" }), player(2)]);
    const [a, b] = streetGroup(s);
    give(s, s.players[0], [a]);
    assert.ok(strongBotTileValue(s, s.players[0], b) > b.price);
  });
});


describe("round limit (quick games)", () => {
  test("rounds count at the first seat and the richest player wins after the last one", () => {
    const s = game([player(1), player(2, { cash: 3_000_000 }), player(3)]);
    s.rules = { startBonus: 200_000, jackpotShare: 0.1, roundLimit: 2 };
    s.roundNumber = 1;
    advanceTurn(s); // P2
    advanceTurn(s); // P3
    assert.equal(s.roundNumber, 1);
    advanceTurn(s); // back to P1: round 2
    assert.equal(s.roundNumber, 2);
    assert.equal(s.currentTurnGamePlayerId, 1);
    advanceTurn(s);
    advanceTurn(s);
    assert.notEqual(s.turnPhase, "finished");
    advanceTurn(s); // round 2 is over
    assert.equal(s.turnPhase, "finished");
    assert.equal(s.winnerGamePlayerId, 2);
    assert.equal(s.roundNumber, 2);
  });

  test("rooms without a round counter play on", () => {
    const s = game();
    s.rules = { startBonus: 200_000, jackpotShare: 0.1, roundLimit: 1 };
    for (let i = 0; i < 6; i++) advanceTurn(s);
    assert.notEqual(s.turnPhase, "finished");
  });
});
