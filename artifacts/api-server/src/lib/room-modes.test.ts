import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createInitialBoard } from "./monopoly-engine";
import { MODE_RULES, applyModeToBoard, isKyivWeekend, levelForXp, modeAvailability, xpForLevel } from "./room-modes";

describe("room modes", () => {
  test("levels follow XP", () => {
    assert.equal(levelForXp(0), 1);
    assert.equal(levelForXp(199), 1);
    assert.equal(levelForXp(200), 2);
    assert.equal(levelForXp(600), 3);
    assert.equal(levelForXp(3000), 6);
    for (let l = 1; l < 12; l++) assert.equal(levelForXp(xpForLevel(l)), l);
  });

  test("modes open one by one with level", () => {
    const player = (level: number) => ({ level, role: "player" });
    const monday = new Date("2026-12-07T12:00:00Z");
    const open = (level: number) =>
      (Object.keys(MODE_RULES) as (keyof typeof MODE_RULES)[]).filter((m) => modeAvailability(m, player(level), monday).available);
    assert.deepEqual(open(1), ["classic", "quick"]);
    assert.deepEqual(open(2), ["classic", "quick", "blitz"]);
    assert.equal(open(6).length, 7, "every level mode is open at 6; Property Draw waits for the weekend");
  });

  test("Property Draw is a weekend mode, except for staff", () => {
    const saturday = new Date("2026-12-12T12:00:00Z");
    const wednesday = new Date("2026-12-09T12:00:00Z");
    assert.equal(isKyivWeekend(saturday), true);
    assert.equal(isKyivWeekend(wednesday), false);
    assert.equal(modeAvailability("property_gamble", { level: 1, role: "player" }, saturday).available, true);
    assert.deepEqual(modeAvailability("property_gamble", { level: 9, role: "player" }, wednesday), { available: false, reason: "weekend" });
    assert.equal(modeAvailability("property_gamble", { level: 1, role: "admin" }, wednesday).available, true);
  });

  test("boards change with the mode", () => {
    const base = createInitialBoard();
    const street = base.find((t) => t.type === "property")!;
    const high = applyModeToBoard("high_stakes", base).find((t) => t.index === street.index)!;
    assert.equal(high.price, street.price * 2);
    assert.equal(applyModeToBoard("fortune", base).filter((t) => t.type === "tax").length, 0);
    assert.equal(applyModeToBoard("jackpot_fever", base).filter((t) => t.type === "jackpot").length, 3);
    assert.deepEqual(applyModeToBoard("classic", base), base);
  });
});
