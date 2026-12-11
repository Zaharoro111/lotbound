import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { compressJson } from "./lib/compress";
import { staticSite } from "./lib/static-site";
import { SessionRequiredError } from "./lib/session";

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
app.use(cors({ origin: true, credentials: true }));
app.use(compressJson);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Outside Replit, the same server also serves the game website (see static-site.ts).
const staticDir = process.env["STATIC_DIR"];
if (staticDir) app.use(staticSite(staticDir));
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SessionRequiredError) {
    res.status(401).json({ error: "Create a guest session to continue" });
    return;
  }
  next(err);
});

export default app;
