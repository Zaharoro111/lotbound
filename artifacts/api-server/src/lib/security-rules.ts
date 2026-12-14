// Pure security rules (no database imports, so tests can load them).

/**
 * Sites allowed to call the API with the player's cookie (CORS). The game itself is served
 * from the same origin, so this only matters for other sites. Extra origins: ALLOWED_ORIGINS
 * (comma-separated). Outside production, local dev servers are allowed too.
 */
const DEFAULT_ORIGINS = ["https://burmalda.homes", "https://www.burmalda.homes"];

export function isAllowedOrigin(origin: string | undefined, env: NodeJS.ProcessEnv = process.env): boolean {
  if (!origin) return true; // same-origin requests, curl, server-to-server
  const extra = (env["ALLOWED_ORIGINS"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if ([...DEFAULT_ORIGINS, ...extra].includes(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin)) return true;
  if (env["NODE_ENV"] !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

/**
 * Game portals that may show the game inside their pages (CSP frame-ancestors). Each portal
 * puts the game in a frame on its own file host, inside a frame on its main site, so both are
 * listed. Extra hosts: FRAME_ANCESTORS (space-separated). Outside production, local pages too.
 */
const PORTAL_ANCESTORS = [
  "https://itch.io", "https://*.itch.io", "https://*.itch.zone", "https://*.hwcdn.net",
  "https://gamejolt.com", "https://*.gamejolt.com", "https://gamejolt.net", "https://*.gamejolt.net",
  "https://newgrounds.com", "https://*.newgrounds.com", "https://*.ungrounded.net",
  "https://crazygames.com", "https://*.crazygames.com", "https://poki.com", "https://*.poki.com", "https://*.poki-gdn.com",
];

export function frameAncestors(env: NodeJS.ProcessEnv = process.env): string {
  const extra = (env["FRAME_ANCESTORS"] ?? "").split(/\s+/).filter((s) => /^https:\/\/[a-z0-9.*-]+$/i.test(s));
  const local = env["NODE_ENV"] !== "production" ? ["http://localhost:*", "http://127.0.0.1:*"] : [];
  return ["'self'", ...PORTAL_ANCESTORS, ...extra, ...local].join(" ");
}

/** Fixed-window counter: at most `max` hits per key in each `windowMs`. */
export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();
  constructor(private max: number, private windowMs: number) {}

  /** Records a hit; returns 0 when allowed, otherwise the seconds to wait. */
  hit(key: string, now = Date.now()): number {
    if (this.hits.size > 50_000) {
      for (const [k, v] of this.hits) if (v.resetAt <= now) this.hits.delete(k);
    }
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return 0;
    }
    entry.count += 1;
    return entry.count > this.max ? Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) : 0;
  }
}
