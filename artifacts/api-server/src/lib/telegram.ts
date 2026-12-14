import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { bugReportsTable, db, siteSettingsTable } from "@workspace/db";
import { logger } from "./logger";
import { RateLimiter } from "./security-rules";
import { commandOf, noticeText, shortDevice, startPayload, type ReportNotice } from "./telegram-text";

/**
 * Support bot. With TELEGRAM_BOT_TOKEN set, Telegram sends the bot's messages to our webhook and the server:
 *  - links the owner's chat when they open the link from the admin panel (/start <code>);
 *  - sends the owner every bug report from the game and every message written to the bot;
 *  - when the owner replies (Reply) to such a notice, sends that reply to the player.
 * The token is read only from the environment and is never logged or sent to the browser.
 */
const API = "https://api.telegram.org";
const OWNER_KEY = "telegram_owner_chat";
const CODE_KEY = "telegram_link_code";
const GAME_URL = "https://burmalda.homes";

const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
export const telegramConfigured = () => /^\d+:[A-Za-z0-9_-]{30,}$/.test(token());

async function call<T>(method: string, body: Record<string, unknown>, timeoutMs = 15_000): Promise<T | null> {
  if (!telegramConfigured()) return null;
  try {
    const res = await fetch(`${API}/bot${token()}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!data.ok) {
      logger.warn({ method, error: data.description }, "Telegram API refused a call");
      return null;
    }
    return data.result ?? null;
  } catch (err) {
    if ((err as Error).name !== "TimeoutError") logger.warn({ method, err: (err as Error).message }, "Telegram API call failed");
    return null;
  }
}

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select().from(siteSettingsTable).where(eq(siteSettingsTable.key, key));
  return row?.value ?? null;
}
async function setSetting(key: string, value: string): Promise<void> {
  await db.insert(siteSettingsTable).values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: siteSettingsTable.key, set: { value, updatedAt: new Date() } });
}

async function ownerChat(): Promise<string | null> {
  return process.env.TELEGRAM_CHAT_ID?.trim() || (await getSetting(OWNER_KEY));
}

let botUsername: string | null = null;
async function username(): Promise<string | null> {
  if (botUsername) return botUsername;
  const me = await call<{ username: string }>("getMe", {});
  botUsername = me?.username ?? null;
  return botUsername;
}

export async function sendText(chatId: string | number, text: string, replyTo?: number): Promise<number | null> {
  const sent = await call<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4000),
    link_preview_options: { is_disabled: true },
    ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}),
  });
  return sent?.message_id ?? null;
}

/** Sends the owner a notice about a report and remembers its id for replies. */
export async function notifyOwner(report: ReportNotice & { userAgent?: string | null }): Promise<void> {
  const chat = await ownerChat();
  if (!chat) return;
  const id = await sendText(chat, noticeText({ ...report, device: report.device ?? shortDevice(report.userAgent) }));
  if (id) await db.update(bugReportsTable).set({ notifyMessageId: String(id) }).where(eq(bugReportsTable.id, report.id));
}

export async function telegramStatus() {
  const configured = telegramConfigured();
  const name = configured ? await username() : null;
  const linked = configured ? Boolean(await ownerChat()) : false;
  let code = await getSetting(CODE_KEY);
  if (!code) {
    code = randomBytes(12).toString("base64url");
    await setSetting(CODE_KEY, code);
  }
  return {
    configured,
    botUsername: name,
    linked,
    linkUrl: name ? `https://t.me/${name}?start=${code}` : null,
  };
}

// ---------------------------------------------------------------- polling

interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { id: number; username?: string; first_name?: string; last_name?: string; is_bot?: boolean };
  text?: string;
  caption?: string;
  reply_to_message?: { message_id: number };
}

const perChat = new RateLimiter(8, 10 * 60_000);

const WELCOME = [
  "Привіт! 👋 Це підтримка гри Lotbound 🎲",
  "",
  "🛠 Знайшли помилку? Опишіть, що сталося і де (стіл, кнопка, телефон чи комп'ютер).",
  "💡 Ідея чи 🤝 пропозиція — теж пишіть сюди.",
  "",
  "Повідомлення одразу отримає розробник.",
  `▶️ Грати: ${GAME_URL}`,
].join("\n");

async function handle(msg: TgMessage): Promise<void> {
  if (msg.chat.type !== "private" || msg.from?.is_bot) return;
  const chatId = String(msg.chat.id);
  const text = (msg.text ?? msg.caption ?? "").trim();
  const owner = await ownerChat();

  const payload = text ? startPayload(text) : null;
  if (payload) {
    const code = await getSetting(CODE_KEY);
    if (code && payload === code) {
      await setSetting(OWNER_KEY, chatId);
      await setSetting(CODE_KEY, randomBytes(12).toString("base64url"));
      await sendText(chatId, "✅ Підключено! Сюди приходитимуть скарги та повідомлення гравців.\n\nЩоб відповісти гравцю, який написав боту, натисніть «Відповісти» (Reply) на його повідомленні.");
      return;
    }
  }

  // The owner answers a player by replying to the notice.
  if (owner && chatId === owner) {
    const replyTo = msg.reply_to_message?.message_id;
    if (replyTo && text) {
      const [report] = await db.select().from(bugReportsTable)
        .where(eq(bugReportsTable.notifyMessageId, String(replyTo)));
      if (report?.telegramChatId) {
        const ok = await sendText(report.telegramChatId, `💬 Відповідь розробника Lotbound:\n\n${text}`);
        await sendText(chatId, ok ? "✅ Відповідь надіслано." : "⚠️ Не вдалося надіслати (можливо, гравець заблокував бота).", msg.message_id);
        if (ok) await db.update(bugReportsTable).set({ status: "done" }).where(and(eq(bugReportsTable.id, report.id), eq(bugReportsTable.status, "new")));
      } else if (report) {
        await sendText(chatId, "ℹ️ Цей гравець написав із гри, а не в Telegram, тому відповісти йому тут не можна.", msg.message_id);
      }
      return;
    }
    if (commandOf(text) === "start") await sendText(chatId, "Ви підключені як розробник. Тут з'являтимуться скарги гравців.");
    return;
  }

  const command = text ? commandOf(text) : null;
  if (command === "start" || command === "help") { await sendText(chatId, WELCOME); return; }
  if (command === "play") { await sendText(chatId, `🎲 Грати в Lotbound: ${GAME_URL}\nБезкоштовно, без реєстрації — просто відкрийте посилання.`); return; }
  if (command === "bug") { await sendText(chatId, "🛠 Опишіть помилку одним повідомленням: що робили, що сталося і на якому пристрої. Я одразу передам розробнику."); return; }
  if (!text || text.length < 3) { await sendText(chatId, "Поки що бот читає лише текст. Опишіть, будь ласка, словами 🙏"); return; }
  if (perChat.hit(chatId) > 0) return;

  const from = msg.from;
  const name = from?.username ? `@${from.username}` : [from?.first_name, from?.last_name].filter(Boolean).join(" ") || `tg:${chatId}`;
  const [report] = await db.insert(bugReportsTable).values({
    username: name.slice(0, 64), source: "telegram", text: text.slice(0, 2000), telegramChatId: chatId,
  }).returning();
  await sendText(chatId, "Дякую! 🙌 Повідомлення передано розробнику. Відповідь прийде сюди.");
  if (report) await notifyOwner({ id: report.id, source: "telegram", username: report.username, text: report.text, roomId: null, page: null, device: null });
}

/**
 * Webhook mode: Telegram calls our server for every message, which also wakes the free Render
 * service from sleep. The secret header proves the call comes from Telegram.
 */
export function webhookSecret(): string {
  return createHash("sha256").update(`tg-webhook:${token()}`).digest("base64url").slice(0, 48);
}

export async function handleUpdate(update: unknown): Promise<void> {
  const message = (update as { message?: TgMessage })?.message;
  if (message) await handle(message).catch((err: unknown) => logger.warn({ err: (err as Error).message }, "Telegram message handling failed"));
}

let started = false;
export function startTelegram(): void {
  if (started || !telegramConfigured()) return;
  started = true;
  const host = process.env.CANONICAL_HOST?.trim() || "burmalda.homes";
  void call("setWebhook", {
    url: `https://${host}/api/telegram/webhook`,
    secret_token: webhookSecret(),
    allowed_updates: ["message"],
    max_connections: 5,
  }).then((ok) => logger.info({ ok: Boolean(ok) }, "Telegram support bot webhook set"));
}

export function validWebhookSecret(given: string | undefined): boolean {
  if (!telegramConfigured() || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(webhookSecret());
  return a.length === b.length && timingSafeEqual(a, b);
}
