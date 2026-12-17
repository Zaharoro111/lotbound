import { pgTable, serial, text, integer, boolean, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

export interface StoredGamePlayer {
  id: number;
  playerId: number | null;
  username: string;
  isBot: boolean;
  color: string;
  position: number;
  cash: number;
  debt: number;
  loanInterestDue: number;
  inJail: boolean;
  jailTurns: number;
  isBankrupt: boolean;
  isVip: boolean;
  activeTitle: string;
  tokenSkin: string;
  diceSkin: string;
  nicknameEffect?: string;
  avatarEffect?: string;
  avatarFrame?: string;
  avatar?: string;
  lastBuildTurnNumber?: number;
  /** Temple blessing/curse of the real player, refreshed before their payouts. */
  templeEffect?: { kind: "blessing" | "curse"; until: string } | null;
  /** Tournament bots play a stronger game: smarter buying, building, auctions and trades. */
  botLevel?: "strong";
  skipNextTurn?: boolean;
  moveBackwardNextTurn?: boolean;
  moveBackwardOnNextMove?: boolean;
}

export interface StoredBoardTile {
  index: number;
  key: string;
  type: "go" | "property" | "railroad" | "utility" | "tax" | "chance" | "event" | "jail" | "free_parking" | "go_to_jail" | "skip" | "back" | "casino" | "property_gamble" | "jackpot";
  colorGroup: string;
  price: number;
  baseRent: number;
  houseCost: number;
  ownerPlayerId: number | null;
  houses: number;
  isMortgaged: boolean;
}

export interface StoredAuctionState {
  tileIndex: number;
  tileKey: string;
  currentBid: number;
  highestBidderId: number | null;
  highestBidderName: string | null;
  minIncrement: number;
  endsAt: string;
}

export interface StoredTradeOffer {
  id: number;
  fromGamePlayerId: number;
  fromUsername: string;
  toGamePlayerId: number;
  toUsername: string;
  offerCash: number;
  offerTileIndices: number[];
  requestCash: number;
  requestTileIndices: number[];
  status: "pending" | "accepted" | "declined";
}

export interface StoredEventCard {
  key: string;
  title: string;
  description: string;
  playerId: number;
}

export interface StoredEventCardChoice {
  playerId: number;
  cardKeys: string[];
}

export interface StoredGameLogEntry {
  id: number;
  text: string;
  type: "roll" | "buy" | "rent" | "auction" | "loan" | "trade" | "event" | "system";
  createdAt: string;
  eventCard?: StoredEventCard;
}

export interface StoredMusicAlbum {
  provider: "youtube" | "spotify" | "soundcloud";
  id: string;
  url: string;
  shared?: boolean;
}

export interface StoredMusicNow {
  index: number;
  /** Seconds into the track when the host last reported. */
  position: number;
  paused: boolean;
  updatedAt: string;
}

export interface StoredRoomState {
  players: StoredGamePlayer[];
  board: StoredBoardTile[];
  jackpotPool?: number;
  currentTurnGamePlayerId: number | null;
  turnPhase: "waiting" | "roll" | "action" | "auction" | "event_card_choice" | "end_turn" | "finished";
  lastDice: number[];
  turnNumber: number;
  /** Rolls made in the current turn: a double gives another roll, and with it another build. */
  rollsThisTurn?: number;
  turnStartedAt?: string;
  /** When the match itself began (not when the room was created). */
  matchStartedAt?: string;
  winnerGamePlayerId: number | null;
  activeAuction: StoredAuctionState | null;
  pendingEventCardChoice?: StoredEventCardChoice;
  nextRollOverride?: { gamePlayerId: number; total: number };
  pendingTrades: StoredTradeOffer[];
  /** Set for a weekly tournament match against strong bots; the prize is paid once per player per week. */
  tournament?: { week: string; prize: number };
  /** Economy of the room's mode (missing in rooms created before modes: classic values apply). */
  rules?: { startBonus: number; jackpotShare: number; roundLimit?: number };
  /** Counts full circles of the table (starts at 1); a mode with a round limit ends after it. */
  roundNumber?: number;
  /** Album a VIP host attached when creating the room (players switch its tracks at the table). */
  /** Older rooms only: the album now lives in its own column (rooms.music_album). */
  musicAlbum?: StoredMusicAlbum;
  recentEvents: StoredGameLogEntry[];
  nextLogId: number;
  nextTradeId: number;
}

export const roomsTable = pgTable("rooms", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  hostPlayerId: integer("host_player_id").notNull().references(() => playersTable.id),
  hostUsername: text("host_username").notNull(),
  status: text("status").notNull().default("waiting"),
  maxPlayers: integer("max_players").notNull().default(4),
  isPrivate: boolean("is_private").notNull().default(false),
  password: text("password"),
  isRanked: boolean("is_ranked").notNull().default(true),
  roomMode: text("room_mode").notNull().default("classic"),
  startingCash: integer("starting_cash").notNull().default(2000000),
  creditLimit: integer("credit_limit").notNull().default(1000000),
  turnTimerSec: integer("turn_timer_sec").notNull().default(60),
  stateJson: jsonb("state_json").$type<StoredRoomState>().notNull(),
  winnerUsername: text("winner_username"),
  winnerNetWorth: integer("winner_net_worth"),
  /** Shared room album: what the host is playing (kept apart from stateJson so game moves never overwrite it). */
  musicNow: jsonb("music_now").$type<StoredMusicNow>(),
  /** Album a VIP host attached; the host can replace it during the match. */
  musicAlbum: jsonb("music_album").$type<StoredMusicAlbum>(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  // Lobby: active rooms, newest finished rooms, and the viewer's own finished rooms.
  index("rooms_status_created_idx").on(table.status, table.createdAt),
  index("rooms_host_status_idx").on(table.hostPlayerId, table.status),
]);

export const roomChatMessagesTable = pgTable("room_chat_messages", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").notNull().references(() => roomsTable.id, { onDelete: "cascade" }),
  playerId: integer("player_id").notNull().references(() => playersTable.id),
  username: text("username").notNull(),
  isVip: boolean("is_vip").notNull().default(false),
  role: text("role").notNull().default("player"),
  text: text("text").notNull(),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  // Every room update reads that room's latest messages.
  index("room_chat_messages_room_id_idx").on(table.roomId, table.id),
]);

export type RoomRow = typeof roomsTable.$inferSelect;
export type RoomChatMessageRow = typeof roomChatMessagesTable.$inferSelect;
