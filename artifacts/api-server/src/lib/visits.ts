import type { Request } from "express";
import { lt } from "drizzle-orm";
import { db, playerVisitsTable } from "@workspace/db";
import { logger } from "./logger";
import { clip } from "./visit-sources";

export { cleanLanding, cleanReferrer } from "./visit-sources";

/**
 * The visitor's address. Render sits behind Cloudflare, which puts the real address in
 * CF-Connecting-IP; Express's req.ip (trust proxy = 1) is the fallback.
 */
export function clientIp(req: Request): string {
  const cf = req.get("cf-connecting-ip")?.trim();
  if (cf && /^[0-9a-fA-F:.]{3,45}$/.test(cf)) return cf;
  return (req.ip ?? "unknown").replace(/^::ffff:/, "");
}

export interface VisitInput {
  playerId: number | null;
  username: string | null;
  kind: "visit" | "guest" | "login";
  referrer?: string | null;
  embed?: string | null;
  path?: string | null;
}

let lastPrune = 0;
const KEEP_DAYS = 90;

export async function recordVisit(req: Request, input: VisitInput): Promise<void> {
  try {
    await db.insert(playerVisitsTable).values({
      playerId: input.playerId,
      username: input.username,
      kind: input.kind,
      ip: clientIp(req),
      forwarded: clip(req.get("x-forwarded-for"), 200),
      country: clip(req.get("cf-ipcountry") ?? req.get("x-vercel-ip-country"), 8),
      userAgent: clip(req.get("user-agent"), 300),
      referrer: input.referrer ?? null,
      embed: input.embed ?? null,
      path: input.path ?? null,
    });
    if (Date.now() - lastPrune > 6 * 3600_000) {
      lastPrune = Date.now();
      await db.delete(playerVisitsTable).where(lt(playerVisitsTable.createdAt, new Date(Date.now() - KEEP_DAYS * 86400_000)));
    }
  } catch (err) {
    logger.warn({ err }, "Could not record a visit");
  }
}
