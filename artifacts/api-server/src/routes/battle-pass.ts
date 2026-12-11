import { Router, type IRouter } from "express";
import { GetBattlePassResponse } from "@workspace/api-zod";
import { getActivePlayer, serializePlayer } from "../lib/session";
import { getBattlePassOverview } from "../lib/battle-pass";

const router: IRouter = Router();

router.get("/battle-pass", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const overview = await getBattlePassOverview(player.id);
  if (!overview) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  res.json(GetBattlePassResponse.parse({ ...overview, player: serializePlayer(player) }));
});

export default router;
