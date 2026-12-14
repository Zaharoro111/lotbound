import type { NextFunction, Request, Response } from "express";
import { sessionPlayerId } from "./session";
import { RateLimiter, frameAncestors } from "./security-rules";

const FRAME_ANCESTORS = frameAncestors();

export { isAllowedOrigin, RateLimiter, frameAncestors } from "./security-rules";

/** Security headers for every response (pages and API). */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Only the game itself and known game portals may show it in a frame (no hidden "click here"
  // tricks on other sites). No X-Frame-Options: it cannot list several sites.
  res.setHeader("Content-Security-Policy", `frame-ancestors ${FRAME_ANCESTORS}`);
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  if (process.env["NODE_ENV"] === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
}

const clientKey = (req: Request) => {
  // A validly signed session names the player (a made-up cookie does not); otherwise the IP.
  const id = sessionPlayerId(req);
  return id !== null ? `p:${id}` : `ip:${req.ip ?? "unknown"}`;
};

/** Express middleware: too many requests from one player or IP get 429. */
export function rateLimit(
  name: string,
  max: number,
  windowMs: number,
  by: "ip" | "client" = "client",
  message = "Забагато запитів. Зачекайте трохи і спробуйте знову.",
) {
  const limiter = new RateLimiter(max, windowMs);
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${name}|${by === "ip" ? `ip:${req.ip ?? "unknown"}` : clientKey(req)}`;
    const wait = limiter.hit(key);
    if (wait > 0) {
      res.setHeader("Retry-After", String(wait));
      res.status(429).json({ error: message });
      return;
    }
    next();
  };
}
