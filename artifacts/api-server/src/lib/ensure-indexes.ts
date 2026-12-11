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

/**
 * Columns and tables added after the first release. `drizzle-kit push` also
 * creates them on Docker hosts, but these idempotent statements make sure the
 * server never starts against an older database (e.g. on Replit).
 */
const SCHEMA = [
  `ALTER TABLE players ADD COLUMN IF NOT EXISTS last_seen_at timestamptz`,
  `ALTER TABLE donation_orders ALTER COLUMN player_id DROP NOT NULL`,
  `CREATE TABLE IF NOT EXISTS site_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
];

/** Runs before the server accepts requests. */
export async function ensureSchema(): Promise<void> {
  for (const statement of SCHEMA) {
    try {
      await pool.query(statement);
    } catch (err) {
      logger.error({ err, statement }, "Could not update the database schema");
    }
  }
}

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
