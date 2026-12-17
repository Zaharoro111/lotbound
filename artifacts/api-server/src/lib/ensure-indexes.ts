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
  `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS music_now jsonb`,
  `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS music_album jsonb`,
  `ALTER TABLE donation_orders ALTER COLUMN player_id DROP NOT NULL`,
  `ALTER TABLE players ADD COLUMN IF NOT EXISTS temple_effect text`,
  `ALTER TABLE players ADD COLUMN IF NOT EXISTS temple_effect_until timestamptz`,
  // Levels follow XP (they used to stay at 1): 2 at 200 XP, 3 at 600, 4 at 1200, 5 at 2000, 6 at 3000.
  // Avatar roulette: drawn cats became photos and emoji flags became real flags.
  `UPDATE store_items SET description = 'Фотография котика с Wikimedia Commons (свободная лицензия).' WHERE slug LIKE 'avatar_cat_%' AND description <> 'Фотография котика с Wikimedia Commons (свободная лицензия).'`,
  `UPDATE store_items SET description = 'Оригинальный нарисованный качок: своя поза и свой наряд, без откровенного.' WHERE slug LIKE 'avatar_gachi_%' AND description <> 'Оригинальный нарисованный качок: своя поза и свой наряд, без откровенного.'`,
  `UPDATE store_items SET description = 'Настоящий флаг страны.' WHERE slug LIKE 'avatar_flag_%' AND description <> 'Настоящий флаг страны.'`,
  `UPDATE players SET level = GREATEST(level, FLOOR((1 + SQRT(1 + xp / 25.0)) / 2)::int) WHERE level < FLOOR((1 + SQRT(1 + xp / 25.0)) / 2)::int`,
  `CREATE TABLE IF NOT EXISTS ttt_lobbies (id serial PRIMARY KEY, name text NOT NULL, host_player_id integer NOT NULL REFERENCES players(id) ON DELETE CASCADE, status text NOT NULL DEFAULT 'waiting', state jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS ttt_lobbies_status_idx ON ttt_lobbies (status, updated_at)`,
  `CREATE TABLE IF NOT EXISTS tournament_wins (id serial PRIMARY KEY, player_id integer NOT NULL REFERENCES players(id) ON DELETE CASCADE, username text NOT NULL, week text NOT NULL, room_id integer NOT NULL, prize integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS tournament_wins_player_week_uq ON tournament_wins (player_id, week)`,
  `CREATE INDEX IF NOT EXISTS tournament_wins_week_idx ON tournament_wins (week)`,
  `CREATE TABLE IF NOT EXISTS temple_offerings (id serial PRIMARY KEY, player_id integer NOT NULL REFERENCES players(id) ON DELETE CASCADE, username text NOT NULL, request_id text NOT NULL, gems integer NOT NULL, outcome text NOT NULL, hours integer NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS temple_offerings_player_request_uq ON temple_offerings (player_id, request_id)`,
  `CREATE INDEX IF NOT EXISTS temple_offerings_created_idx ON temple_offerings (created_at)`,
  `CREATE TABLE IF NOT EXISTS global_chat_messages (id serial PRIMARY KEY, player_id integer REFERENCES players(id) ON DELETE SET NULL, username text NOT NULL, role text NOT NULL DEFAULT 'player', is_vip boolean NOT NULL DEFAULT false, avatar text NOT NULL DEFAULT 'none', text text NOT NULL, is_deleted boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS global_chat_player_idx ON global_chat_messages (player_id, id)`,
  `ALTER TABLE global_chat_messages ADD COLUMN IF NOT EXISTS sticker text`,
  // Donation packs give millions of coins (they used to give a few thousand). Only the old values change.
  // Pablo Escobar on the leader wheel (photo: /leaders/escobar.jpg, names in /leaders/names-*.json).
  `INSERT INTO store_items (slug, category, name, description, price_gems, rarity, is_active, is_roulette_prize, badge_text, balance_note) VALUES ('avatar_leader_escobar', 'avatar', 'Пабло Эскобар', 'Фото из полицейского архива Медельина, 1976.', 0, 'legendary', true, false, 'ЛИДЕР', 'Косметический аватар профиля, без игрового преимущества') ON CONFLICT (slug) DO NOTHING`,
  // "El Patron": an invented mafia-boss avatar sold for gems in the store.
  `INSERT INTO store_items (slug, category, name, description, price_gems, rarity, is_active, is_roulette_prize, badge_text, balance_note) VALUES ('avatar_premium_el_patron', 'avatar', 'Эль Патрон', 'Босс мафии: густые усы, сигара, золотая цепь и вилла на закате. Вымышленный персонаж.', 1200, 'legendary', true, false, 'БОСС', 'Косметический аватар профиля, без игрового преимущества') ON CONFLICT (slug) DO NOTHING`,
  `UPDATE store_items SET coins_reward = 5000000, badge_text = CASE WHEN badge_text = '+1500 монет' THEN '+5 млн монет' ELSE badge_text END WHERE slug = 'gems_starter_pack' AND coins_reward = 1500`,
  `UPDATE store_items SET coins_reward = 10000000 WHERE slug = 'vip_pass_30d' AND coins_reward = 1000`,
  `UPDATE store_items SET coins_reward = 20000000 WHERE slug = 'gems_magnate_vault' AND coins_reward = 5000`,
  `CREATE TABLE IF NOT EXISTS player_packs (id serial PRIMARY KEY, player_id integer NOT NULL REFERENCES players(id) ON DELETE CASCADE, item_id integer NOT NULL REFERENCES store_items(id), item_name text NOT NULL, source text NOT NULL DEFAULT 'monobank', payment_code text, opened_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS donation_payments (id serial PRIMARY KEY, code text NOT NULL CONSTRAINT donation_payments_code_unique UNIQUE, player_id integer REFERENCES players(id) ON DELETE SET NULL, username text NOT NULL, item_id integer NOT NULL REFERENCES store_items(id), item_name text NOT NULL, amount_uah integer NOT NULL, status text NOT NULL DEFAULT 'pending', paid_kop integer, mono_tx_id text, confirmed_by text, created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz)`,
  `CREATE TABLE IF NOT EXISTS mono_jar_transactions (id text PRIMARY KEY, amount_kop integer NOT NULL, comment text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', matched_code text, tx_time timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS site_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS player_visits (id serial PRIMARY KEY, player_id integer REFERENCES players(id) ON DELETE SET NULL, username text, kind text NOT NULL DEFAULT 'visit', ip text NOT NULL, forwarded text, country text, user_agent text, referrer text, embed text, path text, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS player_visits_created_idx ON player_visits (created_at)`,
  `CREATE INDEX IF NOT EXISTS player_visits_player_idx ON player_visits (player_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS bug_reports (id serial PRIMARY KEY, player_id integer REFERENCES players(id) ON DELETE SET NULL, username text NOT NULL, source text NOT NULL DEFAULT 'game', text text NOT NULL, room_id integer, page text, user_agent text, ip text, telegram_chat_id text, status text NOT NULL DEFAULT 'new', created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS bug_reports_created_idx ON bug_reports (created_at)`,
  `ALTER TABLE bug_reports ADD COLUMN IF NOT EXISTS notify_message_id text`,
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
