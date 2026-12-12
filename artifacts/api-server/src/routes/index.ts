import { Router, type IRouter } from "express";
import healthRouter from "./health";
import playerRouter from "./player";
import lobbyRouter from "./lobby";
import roomsRouter from "./rooms";
import storeRouter from "./store";
import adminRouter from "./admin";
import adminToolsRouter from "./admin-tools";
import adminInventoryRouter from "./admin-inventory";
import rewardsRouter from "./rewards";
import rouletteRouter from "./roulette";
import clansRouter from "./clans";
import battlePassRouter from "./battle-pass";
import templeRouter from "./temple";
import tournamentRouter from "./tournament";
import roomModesRouter from "./room-modes";
import globalChatRouter from "./global-chat";

const router: IRouter = Router();

router.use(healthRouter);
router.use(playerRouter);
router.use(lobbyRouter);
router.use(roomsRouter);
router.use(storeRouter);
router.use(adminRouter);
router.use(adminToolsRouter);
router.use(adminInventoryRouter);
router.use(rewardsRouter);
router.use(rouletteRouter);
router.use(clansRouter);
router.use(battlePassRouter);
router.use(templeRouter);
router.use(tournamentRouter);
router.use(roomModesRouter);
router.use(globalChatRouter);

export default router;
