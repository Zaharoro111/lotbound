import { and, eq, gte, inArray, sql } from "drizzle-orm";
import {
  db,
  donationOrdersTable,
  donationPaymentsTable,
  monoJarTransactionsTable,
  playerPacksTable,
  playersTable,
  storeItemsTable,
  type DonationPaymentRow,
} from "@workspace/db";
import { logger } from "./logger";

/**
 * Donations through a monobank jar ("банка").
 *
 * The player starts a donation for a store item and gets a 6-digit code. They pay the
 * shown amount into the jar with that code in the comment. With MONO_TOKEN set the
 * server reads the jar's statement from the monobank API (once a minute while a
 * donation is waiting) and credits the item by itself; without it an admin confirms
 * the code by hand. Nothing here trusts data sent to us: we only read monobank.
 *
 * Settings (Render → Environment):
 *   MONO_JAR_URL        link to the jar, https://send.monobank.ua/jar/XXXX (turns donations on)
 *   MONO_TOKEN          personal API token from https://api.monobank.ua (automatic crediting)
 *   MONO_JAR_ID         only if the account has several jars and the right one isn't found
 *   DONATE_UAH_PER_USD  price conversion, default 42
 */

export const PENDING_HOURS = 48;
// MONO_API_URL only for local tests against a fake bank.
const MONO_API = process.env["MONO_API_URL"] ?? "https://api.monobank.ua";
const MIN_CALL_GAP_MS = 61_000; // monobank allows one statement call a minute

import { codesInComment, donationConfig, payUrl } from "./donation-codes";
export { codesInComment, donationConfig, newDonationCode, payUrl, uahPrice } from "./donation-codes";

export function paymentView(row: DonationPaymentRow) {
  const cfg = donationConfig();
  return {
    code: row.code,
    amountUah: row.amountUah,
    itemId: row.itemId,
    itemName: row.itemName,
    status: row.status as "pending" | "paid" | "cancelled",
    createdAt: row.createdAt.toISOString(),
    paidAt: row.paidAt?.toISOString() ?? null,
    payUrl: cfg.jarUrl ? payUrl(cfg.jarUrl, row.amountUah, row.code) : null,
  };
}

// ---------------------------------------------------------------- crediting

/**
 * Marks a pending payment paid and gives the player the item. Returns false when the
 * code is unknown or already handled. Safe to call twice: the row is locked.
 */
export async function creditPayment(code: string, how: { paidKop?: number; monoTxId?: string; confirmedBy?: string }) {
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(donationPaymentsTable)
      .where(eq(donationPaymentsTable.code, code)).for("update");
    if (!payment || payment.status === "paid") return false;
    const [item] = await tx.select().from(storeItemsTable).where(eq(storeItemsTable.id, payment.itemId));
    const [player] = payment.playerId
      ? await tx.select().from(playersTable).where(eq(playersTable.id, payment.playerId)).for("update")
      : [];
    if (item && player) {
      // The money is recorded now; the contents wait in the inventory until the player opens the pack.
      await tx.insert(donationOrdersTable).values({
        playerId: player.id, username: player.username, itemId: item.id, itemName: item.name,
        paymentMethod: "monobank", amountUsd: item.priceUsd, amountGems: 0, status: "completed",
      });
      await tx.insert(playerPacksTable).values({ playerId: player.id, itemId: item.id, itemName: item.name, paymentCode: payment.code });
    }
    await tx.update(donationPaymentsTable).set({
      status: "paid",
      paidAt: new Date(),
      paidKop: how.paidKop ?? payment.amountUah * 100,
      monoTxId: how.monoTxId ?? null,
      confirmedBy: how.confirmedBy ?? null,
    }).where(eq(donationPaymentsTable.id, payment.id));
    return true;
  });
}

interface StatementItem { id: string; time: number; amount: number; comment?: string; description?: string }

/** Records jar top-ups we haven't seen and credits the ones whose comment has a waiting code and enough money. */
export async function processStatement(items: StatementItem[]) {
  let credited = 0;
  for (const it of items) {
    if (!(it.amount > 0) || !it.id) continue;
    const comment = (it.comment ?? "").slice(0, 300);
    const inserted = await db.insert(monoJarTransactionsTable).values({
      id: it.id,
      amountKop: it.amount,
      comment,
      description: (it.description ?? "").slice(0, 200),
      txTime: new Date(it.time * 1000),
    }).onConflictDoNothing().returning();
    if (!inserted.length) continue;

    const codes = codesInComment(comment);
    if (!codes.length) continue;
    const candidates = await db.select().from(donationPaymentsTable)
      .where(and(inArray(donationPaymentsTable.code, codes), inArray(donationPaymentsTable.status, ["pending", "cancelled"])));
    const match = candidates.find((p) => it.amount >= p.amountUah * 100);
    if (!match) continue;
    if (await creditPayment(match.code, { paidKop: it.amount, monoTxId: it.id })) {
      await db.update(monoJarTransactionsTable).set({ matchedCode: match.code }).where(eq(monoJarTransactionsTable.id, it.id));
      credited += 1;
      logger.info({ code: match.code, item: match.itemName }, "Donation credited");
    }
  }
  return credited;
}

// ---------------------------------------------------------------- monobank polling

const state = {
  jarId: null as string | null,
  jarTitle: null as string | null,
  lastCallAt: 0,
  lastSyncAt: null as Date | null,
  lastError: null as string | null,
  timer: null as NodeJS.Timeout | null,
};

export function syncStatus() {
  return { jarTitle: state.jarTitle, lastSyncAt: state.lastSyncAt?.toISOString() ?? null, lastError: state.lastError };
}

async function monoGet<T>(path: string): Promise<T> {
  state.lastCallAt = Date.now();
  const res = await fetch(`${MONO_API}${path}`, { headers: { "X-Token": process.env["MONO_TOKEN"] ?? "" } });
  if (!res.ok) throw new Error(`monobank ${res.status}`);
  return (await res.json()) as T;
}

async function resolveJar(): Promise<string> {
  if (state.jarId) return state.jarId;
  const fixed = process.env["MONO_JAR_ID"]?.trim();
  const info = await monoGet<{ jars?: { id: string; sendId?: string; title?: string }[] }>("/personal/client-info");
  const jars = info.jars ?? [];
  const tail = donationConfig().jarUrl?.split("/jar/")[1] ?? "";
  const jar = jars.find((j) => j.id === fixed)
    ?? jars.find((j) => !!tail && !!j.sendId && (j.sendId === tail || j.sendId.endsWith(`/${tail}`) || j.sendId.endsWith(tail)))
    ?? (jars.length === 1 ? jars[0] : undefined);
  if (!jar) {
    logger.warn({ jars: jars.map((j) => ({ id: j.id, title: j.title })) }, "monobank jar not found: set MONO_JAR_ID to one of these ids");
    throw new Error("jar not found (set MONO_JAR_ID)");
  }
  state.jarId = jar.id;
  state.jarTitle = jar.title ?? null;
  return jar.id;
}

async function syncNow() {
  try {
    const jarId = await resolveJar();
    if (Date.now() - state.lastCallAt < MIN_CALL_GAP_MS) { scheduleSync(); return; }
    const from = Math.floor(Date.now() / 1000) - PENDING_HOURS * 3600 - 3600;
    const items = await monoGet<StatementItem[]>(`/personal/statement/${jarId}/${from}`);
    await processStatement(items);
    state.lastSyncAt = new Date();
    state.lastError = null;
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : String(err);
    logger.warn({ error: state.lastError }, "monobank sync failed");
  }
}

/** Runs a sync as soon as monobank's one-call-a-minute limit allows. */
export function scheduleSync(): number {
  if (!donationConfig().auto) return 0;
  const wait = Math.max(0, state.lastCallAt + MIN_CALL_GAP_MS - Date.now());
  if (!state.timer) {
    state.timer = setTimeout(() => { state.timer = null; void syncNow(); }, wait);
  }
  return Math.ceil(wait / 1000);
}

async function hasWaitingPayments() {
  const since = new Date(Date.now() - PENDING_HOURS * 3600_000);
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(donationPaymentsTable)
    .where(and(eq(donationPaymentsTable.status, "pending"), gte(donationPaymentsTable.createdAt, since)));
  return (row?.n ?? 0) > 0;
}

/** Checks the jar every minute, but only while somebody's donation is waiting. */
export function startDonationSync() {
  if (!donationConfig().auto) return;
  const tick = async () => {
    try { if (await hasWaitingPayments()) scheduleSync(); } catch { /* database busy: next tick */ }
  };
  void tick();
  setInterval(tick, 30_000).unref();
}
