import { Router, type IRouter } from "express";
import { getActivePlayer } from "../lib/session";
import { MAX_MODE_LEVEL, MODE_RULES, ROOM_MODES, isKyivWeekend, modeAvailability, xpForLevel } from "../lib/room-modes";

/** Which room modes the player can create now, and what each one changes. */
const router: IRouter = Router();

router.get("/room-modes", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  res.json({
    level: player.level,
    xp: player.xp,
    levelXp: xpForLevel(player.level),
    nextLevelXp: xpForLevel(player.level + 1),
    maxModeLevel: MAX_MODE_LEVEL,
    isWeekend: isKyivWeekend(),
    isStaff: player.role === "admin" || player.role === "moderator",
    modes: ROOM_MODES.map((id) => {
      const r = MODE_RULES[id];
      const access = modeAvailability(id, player);
      return { id, ...r, available: access.available, reason: access.reason ?? null };
    }),
  });
});

export default router;
