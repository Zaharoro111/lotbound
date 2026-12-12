import { Router, type IRouter, type Request, type Response } from "express";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { db, donationPaymentsTable, monoJarTransactionsTable, storeItemsTable } from "@workspace/db";
import { getActivePlayer, hasActiveVip } from "../lib/session";
import {
  PENDING_HOURS, creditPayment, donationConfig, newDonationCode, paymentView, scheduleSync, syncStatus, uahPrice,
} from "../lib/donations";
import { requireStaff } from "./admin-tools";

const router: IRouter = Router();

const codeParam = (raw: unknown) => (typeof raw === "string" && /^\d{6}$/.test(raw) ? raw : null);

router.get("/store/donate/config", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const cfg = donationConfig();
  const since = new Date(Date.now() - PENDING_HOURS * 3600_000);
  const pending = cfg.enabled
    ? await db.select().from(donationPaymentsTable).where(and(
      eq(donationPaymentsTable.playerId, player.id),
      eq(donationPaymentsTable.status, "pending"),
      gte(donationPaymentsTable.createdAt, since),
    )).orderBy(desc(donationPaymentsTable.createdAt)).limit(5)
    : [];
  res.json({ ...cfg, pending: pending.map(paymentView) });
});

router.post("/store/donate", async (req, res): Promise<void> => {
  const player = await getActivePlayer(req, res);
  const cfg = donationConfig();
  if (!cfg.enabled) {
    res.status(503).json({ error: "Donations are not connected yet" });
    return;
  }
  const itemId = Number(req.body?.itemId);
  const [item] = Number.isInteger(itemId)
    ? await db.select().from(storeItemsTable).where(eq(storeItemsTable.id, itemId))
    : [];
  if (!item || !item.isActive || !(item.priceUsd > 0) || item.category === "avatar") {
    res.status(404).json({ error: "Store item not available" });
    return;
  }
  if (item.isVipExclusive && !hasActiveVip(player)) {
    res.status(403).json({ error: "VIP membership is required" });
    return;
  }
  if (item.category === "battle_pass" && player.battlePassPremium) {
    res.status(409).json({ error: "Premium battle pass is already active" });
    return;
  }

  // The same item asked again within the waiting window keeps its code, so a paid code is never lost.
  const since = new Date(Date.now() - PENDING_HOURS * 3600_000);
  const [existing] = await db.select().from(donationPaymentsTable).where(and(
    eq(donationPaymentsTable.playerId, player.id),
    eq(donationPaymentsTable.itemId, item.id),
    eq(donationPaymentsTable.status, "pending"),
    gte(donationPaymentsTable.createdAt, since),
  )).limit(1);
  if (existing) {
    res.json(paymentView(existing));
    return;
  }
  const [open] = await db.select({ id: donationPaymentsTable.id }).from(donationPaymentsTable).where(and(
    eq(donationPaymentsTable.playerId, player.id),
    eq(donationPaymentsTable.status, "pending"),
    gte(donationPaymentsTable.createdAt, since),
  )).offset(4).limit(1);
  if (open) {
    res.status(429).json({ error: "Finish or cancel your other donations first" });
    return;
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const rows = await db.insert(donationPaymentsTable).values({
      code: newDonationCode(),
      playerId: player.id,
      username: player.username,
      itemId: item.id,
      itemName: item.name,
      amountUah: uahPrice(item.priceUsd, cfg.uahPerUsd),
    }).onConflictDoNothing().returning();
    if (rows[0]) {
      scheduleSync();
      res.json(paymentView(rows[0]));
      return;
    }
  }
  res.status(500).json({ error: "Could not create a payment code, try again" });
});

async function ownPayment(req: Request, res: Response) {
  const player = await getActivePlayer(req, res);
  const code = codeParam(req.params["code"]);
  const [row] = code
    ? await db.select().from(donationPaymentsTable).where(and(eq(donationPaymentsTable.code, code), eq(donationPaymentsTable.playerId, player.id)))
    : [];
  if (!row) res.status(404).json({ error: "Payment not found" });
  return row ?? null;
}

router.get("/store/donate/:code", async (req, res): Promise<void> => {
  const row = await ownPayment(req, res);
  if (row) res.json(paymentView(row));
});

/** "I paid": look at the jar as soon as monobank allows. */
router.post("/store/donate/:code/check", async (req, res): Promise<void> => {
  const row = await ownPayment(req, res);
  if (!row) return;
  const waitSec = row.status === "pending" ? scheduleSync() : 0;
  res.json({ ...paymentView(row), nextCheckInSec: waitSec });
});

router.post("/store/donate/:code/cancel", async (req, res): Promise<void> => {
  const row = await ownPayment(req, res);
  if (!row) return;
  if (row.status === "pending") {
    // A cancelled code still gets credited if the money arrives later.
    const [updated] = await db.update(donationPaymentsTable).set({ status: "cancelled" })
      .where(and(eq(donationPaymentsTable.id, row.id), eq(donationPaymentsTable.status, "pending"))).returning();
    res.json(paymentView(updated ?? row));
    return;
  }
  res.json(paymentView(row));
});

// ---------------------------------------------------------------- admin

router.get("/admin/donations", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res);
  if (!actor) return;
  const [payments, unmatched] = await Promise.all([
    db.select().from(donationPaymentsTable).orderBy(desc(donationPaymentsTable.createdAt)).limit(100),
    db.select().from(monoJarTransactionsTable).where(isNull(monoJarTransactionsTable.matchedCode))
      .orderBy(desc(monoJarTransactionsTable.txTime)).limit(50),
  ]);
  const cfg = donationConfig();
  res.json({
    enabled: cfg.enabled,
    auto: cfg.auto,
    uahPerUsd: cfg.uahPerUsd,
    ...syncStatus(),
    payments: payments.map((p) => ({ ...paymentView(p), username: p.username, paidUah: p.paidKop != null ? p.paidKop / 100 : null, confirmedBy: p.confirmedBy })),
    unmatched: unmatched.map((t) => ({ id: t.id, amountUah: t.amountKop / 100, comment: t.comment, time: t.txTime.toISOString() })),
  });
});

router.post("/admin/donations/:code/confirm", async (req, res): Promise<void> => {
  const actor = await requireStaff(req, res, true);
  if (!actor) return;
  const code = codeParam(req.params["code"]);
  const txId = typeof req.body?.txId === "string" ? req.body.txId : null;
  if (!code) {
    res.status(400).json({ error: "A 6-digit code is required" });
    return;
  }
  const [tx] = txId ? await db.select().from(monoJarTransactionsTable).where(eq(monoJarTransactionsTable.id, txId)) : [];
  const ok = await creditPayment(code, { confirmedBy: actor.username, paidKop: tx?.amountKop, monoTxId: tx?.id });
  if (!ok) {
    res.status(409).json({ error: "No waiting payment with this code" });
    return;
  }
  if (tx) await db.update(monoJarTransactionsTable).set({ matchedCode: code }).where(eq(monoJarTransactionsTable.id, tx.id));
  res.json({ success: true });
});

export default router;
