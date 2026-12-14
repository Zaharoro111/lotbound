import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { compressJson } from "./lib/compress";
import { staticSite, type PageMeta } from "./lib/static-site";
import { db, roomsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { SessionRequiredError } from "./lib/session";
import { isAllowedOrigin, rateLimit, securityHeaders } from "./lib/security";

const app: Express = express();
// Replit and most hosts put one proxy in front of the app; use the real client IP.
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(securityHeaders);
// Only the game's own sites may call the API with a player's cookie.
app.use(cors({ origin: (origin, done) => done(null, isAllowedOrigin(origin)), credentials: true }));
app.use(compressJson);
app.use(cookieParser());

// Request limits (per player, or per IP before sign-in). The game polls about once a second.
app.use("/api", rateLimit("api", 1500, 60_000));
app.post("/api/auth/guest", rateLimit("guest", 8, 10 * 60_000, "ip", "Забагато нових акаунтів з цієї мережі. Спробуйте за 10 хвилин."));
app.post(["/api/chat", "/api/rooms/:roomId/chat"], rateLimit("chat", 12, 20_000, "client", "Ви пишете надто часто. Зачекайте кілька секунд."));
app.post(["/api/store/purchase", "/api/store/donate", "/api/store/roulette/spin", "/api/store/avatar-roulette/spin", "/api/store/leader-roulette/spin"],
  rateLimit("shop", 40, 60_000));
app.post("/api/reports", rateLimit("reports", 5, 10 * 60_000, "client", "Забагато скарг поспіль. Спробуйте за кілька хвилин."));
app.post("/api/visit", rateLimit("visit", 20, 10 * 60_000, "ip"));
app.post("/api/rooms", rateLimit("create-room", 15, 10 * 60_000));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Outside Replit, the same server also serves the game website (see static-site.ts).
/**
 * Link preview for a table invite: a shared /game/<id> link shows which table the
 * friend is called to (in Telegram, Viber, Discord...). Game pages stay out of search.
 */
async function tableInviteMeta(pathname: string): Promise<PageMeta | null> {
  const m = /^\/game\/(\d{1,9})\/?$/.exec(pathname);
  if (!m) return null;
  const id = Number(m[1]);
  const url = `https://burmalda.homes/game/${id}`;
  const [room] = await db
    .select({
      name: roomsTable.name,
      status: roomsTable.status,
      isPrivate: roomsTable.isPrivate,
      maxPlayers: roomsTable.maxPlayers,
      winner: roomsTable.winnerUsername,
      players: sql<number>`jsonb_array_length(${roomsTable.stateJson}->'players')`.mapWith(Number),
    })
    .from(roomsTable)
    .where(eq(roomsTable.id, id));
  if (!room) return null;
  const name = room.isPrivate ? "приватний стіл" : `стіл «${room.name}»`;
  if (room.status === "finished") {
    return {
      title: `Партію за столом «${room.isPrivate ? "приватний" : room.name}» завершено — Lotbound`,
      description: `${room.winner ? `Переможець: ${room.winner}. ` : ""}Зіграй і ти: онлайн-гра про бізнес і нерухомість, безкоштовно в браузері.`,
      url, noindex: true,
    };
  }
  return {
    title: `🎲 Тебе кличуть за ${name} — Lotbound`,
    description: `${room.players}/${room.maxPlayers} гравців${room.status === "waiting" ? " · чекаємо на тебе" : " · партія йде"}. Онлайн-гра про бізнес і нерухомість: купуй, торгуйся, вигравай. Безкоштовно, без реєстрації.`,
    url, noindex: true,
  };
}

const staticDir = process.env["STATIC_DIR"];
if (staticDir) {
  // Pages opened on another address (e.g. the host's own *.onrender.com) move to the
  // main domain, so search engines index one site. API calls are left alone.
  const canonicalHost = process.env["CANONICAL_HOST"];
  if (canonicalHost) {
    app.use((req, res, next) => {
      if ((req.method === "GET" || req.method === "HEAD") && !req.path.startsWith("/api") && req.hostname !== canonicalHost && req.hostname.endsWith(".onrender.com")) {
        res.redirect(301, `https://${canonicalHost}${req.originalUrl}`);
        return;
      }
      next();
    });
  }
  app.use(staticSite(staticDir, { pageMeta: tableInviteMeta }));
}
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SessionRequiredError) {
    res.status(401).json({ error: "Create a guest session to continue" });
    return;
  }
  next(err);
});

export default app;
