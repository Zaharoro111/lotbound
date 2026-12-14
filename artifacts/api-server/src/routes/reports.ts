import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { bugReportsTable, db } from "@workspace/db";
import { getActivePlayer } from "../lib/session";
import { clientIp } from "../lib/visits";
import { cleanLanding } from "../lib/visit-sources";
import { handleUpdate, notifyOwner, sendText, telegramConfigured, telegramStatus, validWebhookSecret } from "../lib/telegram";
import { audit, requireStaff } from "./admin-tools";

/** Bug reports from the in-game form, the admin list, and the support bot's settings. */
const router: IRouter = Router();

router.post("/reports", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 5 || text.length > 2000) {
    res.status(400).json({ error: "Опишіть проблему (від 5 до 2000 символів)." });
    return;
  }
  const roomId = Number(body.roomId);
  const [report] = await db.insert(bugReportsTable).values({
    playerId: player.id,
    username: player.username,
    source: "game",
    text,
    roomId: Number.isInteger(roomId) && roomId > 0 ? roomId : null,
    page: cleanLanding(body.page),
    userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
    ip: clientIp(req),
  }).returning();
  if (report) void notifyOwner({ ...report, device: null });
  res.json({ ok: true, id: report?.id });
});

router.get("/admin/reports", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const rows = await db.select().from(bugReportsTable).orderBy(desc(bugReportsTable.createdAt)).limit(200);
  res.json(rows.map((r) => ({
    id: r.id, playerId: r.playerId, username: r.username, source: r.source, text: r.text, roomId: r.roomId,
    page: r.page, userAgent: r.userAgent, ip: r.ip, status: r.status, canReply: Boolean(r.telegramChatId),
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/admin/reports/:id/status", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = Number(req.params.id);
  const status = (req.body as { status?: unknown })?.status;
  if (!Number.isInteger(id) || (status !== "new" && status !== "done")) {
    res.status(400).json({ error: "Bad request" });
    return;
  }
  await db.update(bugReportsTable).set({ status }).where(eq(bugReportsTable.id, id));
  res.json({ ok: true });
});

router.post("/admin/reports/:id/reply", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const id = Number(req.params.id);
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const [report] = Number.isInteger(id) ? await db.select().from(bugReportsTable).where(eq(bugReportsTable.id, id)) : [];
  if (!report?.telegramChatId || text.length < 1 || text.length > 3000) {
    res.status(400).json({ error: "Відповісти можна лише на повідомлення з Telegram." });
    return;
  }
  const sent = await sendText(report.telegramChatId, `💬 Відповідь розробника Lotbound:\n\n${text}`);
  if (!sent) {
    res.status(502).json({ error: "Telegram не прийняв повідомлення." });
    return;
  }
  await db.update(bugReportsTable).set({ status: "done" }).where(eq(bugReportsTable.id, id));
  await audit(actor, "report_reply", "report", String(id), text.slice(0, 200));
  res.json({ ok: true });
});

router.get("/admin/telegram", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  res.json(await telegramStatus());
});

router.post("/admin/telegram/test", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const status = await telegramStatus();
  if (!telegramConfigured() || !status.linked) {
    res.status(400).json({ error: "Бот ще не підключений." });
    return;
  }
  await notifyOwner({ id: 0, source: "game", username: actor.username, text: "Тестове повідомлення з адмінки ✅", roomId: null, page: null, device: null });
  res.json({ ok: true });
});

router.post("/telegram/webhook", async (req, res): Promise<void> => {
  if (!validWebhookSecret(req.get("x-telegram-bot-api-secret-token"))) {
    res.status(403).end();
    return;
  }
  res.status(200).json({ ok: true });
  void handleUpdate(req.body);
});

export default router;
