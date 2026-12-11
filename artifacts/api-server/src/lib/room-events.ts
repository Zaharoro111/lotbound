import { EventEmitter } from "node:events";
import { pool } from "@workspace/db";
import { logger } from "./logger";

/**
 * "Room changed" notifications, shared by every server instance through
 * PostgreSQL LISTEN/NOTIFY. An instance that saves a room calls
 * notifyRoomChanged(); every instance with viewers of that room hears it.
 */

const CHANNEL = "lotbound_room_updates";
const connectClient = () => pool.connect();
type PoolClient = Awaited<ReturnType<typeof connectClient>>;

const bus = new EventEmitter();
bus.setMaxListeners(0);

let listener: PoolClient | null = null;
let connecting: Promise<void> | null = null;
let retryTimer: NodeJS.Timeout | null = null;

function dropListener(client: PoolClient) {
  if (listener !== client) return;
  listener = null;
  try {
    client.release(true);
  } catch {
    // Already released.
  }
  // Viewers still poll as a fallback; reconnect so pushes resume.
  if (!retryTimer && bus.listenerCount("room") > 0) {
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void ensureListening().catch(() => undefined);
    }, 2000);
  }
}

async function ensureListening(): Promise<void> {
  if (listener) return;
  connecting ??= (async () => {
    const client = await connectClient();
    try {
      await client.query(`LISTEN ${CHANNEL}`);
    } catch (err) {
      client.release(true);
      throw err;
    }
    client.on("notification", (msg) => {
      const roomId = Number(msg.payload);
      if (Number.isInteger(roomId) && roomId > 0) bus.emit("room", roomId);
    });
    client.on("error", (err) => {
      logger.warn({ err }, "Room update listener lost its database connection");
      dropListener(client);
    });
    listener = client;
  })().finally(() => {
    connecting = null;
  });
  return connecting;
}

/** Tell every server instance that this room's state, chat or status changed. */
export function notifyRoomChanged(roomId: number): void {
  pool.query("SELECT pg_notify($1, $2)", [CHANNEL, String(roomId)]).catch((err) => {
    logger.warn({ err, roomId }, "pg_notify failed; notifying this instance only");
    bus.emit("room", roomId);
  });
}

/** Calls `onChange` whenever the room changes. Returns the unsubscribe function. */
export async function subscribeRoom(roomId: number, onChange: () => void): Promise<() => void> {
  const handler = (changedId: number) => {
    if (changedId === roomId) onChange();
  };
  bus.on("room", handler);
  try {
    await ensureListening();
  } catch (err) {
    // Without LISTEN this instance still hears its own changes through the fallback above.
    logger.warn({ err }, "Could not LISTEN for room updates");
  }
  return () => {
    bus.off("room", handler);
  };
}
