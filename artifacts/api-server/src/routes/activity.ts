import { Router, type IRouter } from "express";
import { and, desc, eq, gte, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, playersTable, playerVisitsTable, siteSettingsTable } from "@workspace/db";
import { sessionPlayerId } from "../lib/session";
import { cleanLanding, cleanReferrer, recordVisit } from "../lib/visits";
import { normalizeContacts, publicContacts, type Contacts } from "../lib/contacts";
import { audit, requireStaff } from "./admin-tools";

/** Visit log for the admin "Activity" window, and the owner's public contact links. */
const router: IRouter = Router();

// The page reports each opening once per tab (and again after a new profile is created).
router.post("/visit", async (req, res): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const playerId = sessionPlayerId(req);
  let username: string | null = null;
  if (playerId !== null) {
    const [row] = await db.select({ username: playersTable.username }).from(playersTable).where(eq(playersTable.id, playerId));
    username = row?.username ?? null;
  }
  await recordVisit(req, {
    playerId: username ? playerId : null,
    username,
    kind: "visit",
    referrer: cleanReferrer(body.referrer),
    embed: cleanReferrer(body.embed),
    path: cleanLanding(body.path),
  });
  res.status(204).end();
});

router.get("/admin/activity", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 64) : "";
  const playerId = Number(req.query.player);
  const where: SQL[] = [];
  if (Number.isInteger(playerId) && playerId > 0) where.push(eq(playerVisitsTable.playerId, playerId));
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    where.push(or(ilike(playerVisitsTable.username, like), ilike(playerVisitsTable.ip, like),
      ilike(playerVisitsTable.referrer, like), ilike(playerVisitsTable.embed, like))!);
  }
  const since = new Date(Date.now() - 24 * 3600_000);
  const [rows, [today]] = await Promise.all([
    db.select().from(playerVisitsTable).where(where.length ? and(...where) : undefined)
      .orderBy(desc(playerVisitsTable.createdAt)).limit(300),
    db.select({
      visits: sql<number>`count(*)`.mapWith(Number),
      ips: sql<number>`count(distinct ${playerVisitsTable.ip})`.mapWith(Number),
      guests: sql<number>`count(*) filter (where ${playerVisitsTable.kind} = 'guest')`.mapWith(Number),
    }).from(playerVisitsTable).where(gte(playerVisitsTable.createdAt, since)),
  ]);
  res.json({
    today: today ?? { visits: 0, ips: 0, guests: 0 },
    visits: rows.map((v) => ({
      id: v.id,
      playerId: v.playerId,
      username: v.username,
      kind: v.kind,
      ip: v.ip,
      forwarded: v.forwarded,
      country: v.country,
      userAgent: v.userAgent,
      referrer: v.referrer,
      embed: v.embed,
      path: v.path,
      createdAt: v.createdAt.toISOString(),
    })),
  });
});

// ---------------------------------------------------------------- contacts

const CONTACTS_KEY = "contacts";

async function readContacts(): Promise<Contacts> {
  const [row] = await db.select().from(siteSettingsTable).where(eq(siteSettingsTable.key, CONTACTS_KEY));
  if (!row) return { note: "" };
  try {
    return normalizeContacts(JSON.parse(row.value)).contacts;
  } catch {
    return { note: "" };
  }
}

router.get("/contacts", async (_req, res): Promise<void> => {
  res.setHeader("Cache-Control", "public, max-age=60");
  res.json(publicContacts(await readContacts()));
});

router.get("/admin/contacts", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  res.json(await readContacts());
});

router.put("/admin/contacts", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const { contacts, invalid } = normalizeContacts(req.body);
  if (invalid.length) {
    res.status(400).json({ error: `Неправильне значення: ${invalid.join(", ")}`, invalid });
    return;
  }
  const value = JSON.stringify(contacts);
  await db.insert(siteSettingsTable).values({ key: CONTACTS_KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: siteSettingsTable.key, set: { value, updatedAt: new Date() } });
  const filled = Object.keys(contacts).filter((k) => k !== "note");
  await audit(actor, "contacts", "site", "contacts", filled.length ? filled.join(", ") : "очищено");
  res.json(contacts);
});

export default router;
