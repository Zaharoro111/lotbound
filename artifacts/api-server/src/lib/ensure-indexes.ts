import { pool } from "@workspace/db";
import { logger } from "./logger";

/**
 * Indexes the hot queries rely on. They are also declared in the Drizzle schema
 * (lib/db/src/schema/rooms.ts, same names), but creating them here at startup
 * means a fresh or published database gets them without anyone running
 * `drizzle-kit push` by hand. IF NOT EXISTS makes this a no-op afterwards.
 */
const INDEXES = [
  `CREATE INDEX IF NOT EXISTS rooms_status_created_idx ON rooms (status, created_at)`,
  `CREATE INDEX IF NOT EXISTS rooms_host_status_idx ON rooms (host_player_id, status)`,
  `CREATE INDEX IF NOT EXISTS room_chat_messages_room_id_idx ON room_chat_messages (room_id, id)`,
];

export async function ensureIndexes(): Promise<void> {
  for (const statement of INDEXES) {
    try {
      await pool.query(statement);
    } catch (err) {
      // The game still works without them, only slower: never block startup.
      logger.warn({ err, statement }, "Could not create index");
    }
  }
}
