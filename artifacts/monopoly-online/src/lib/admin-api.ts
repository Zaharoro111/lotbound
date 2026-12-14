/** Small client for the admin tools (routes/admin-tools.ts on the server). */

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function adminFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: init.method ?? "GET",
    credentials: "include",
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new AdminApiError(data.error ?? `HTTP ${response.status}`, response.status);
  return data as T;
}

export type DirectoryFilter = "all" | "online" | "banned" | "muted" | "vip" | "staff" | "inactive";
export type DirectorySort = "last_seen" | "rating" | "created" | "games" | "name";

export interface DirectoryPlayer {
  id: number;
  username: string;
  role: "player" | "moderator" | "admin";
  rating: number;
  wins: number;
  gamesPlayed: number;
  coins: number;
  gems: number;
  isVip: boolean;
  isBanned: boolean;
  isMuted: boolean;
  banReason: string | null;
  equippedAvatar: string;
  equippedAvatarFrame: string;
  equippedAvatarEffect: string;
  createdAt: string;
  lastSeenAt: string | null;
  activeRooms: number;
}

export interface PlayerDetails {
  id: number;
  username: string;
  role: "player" | "moderator" | "admin";
  createdAt: string;
  lastSeenAt: string | null;
  rating: number;
  wins: number;
  gamesPlayed: number;
  level: number;
  coins: number;
  gems: number;
  isVip: boolean;
  vipExpiresAt: string | null;
  isBanned: boolean;
  isMuted: boolean;
  banReason: string | null;
  clan: { name: string; tag: string; role: string } | null;
  visits: { ip: string; country: string | null; kind: string; referrer: string | null; embed: string | null; createdAt: string }[];
  purchases: { count: number; totalUsd: number };
  rooms: { id: number; name: string; status: string; isHost: boolean; eliminated: boolean }[];
  history: { id: number; actorUsername: string; action: string; details: string; createdAt: string }[];
}

export interface Announcement {
  text: string;
  tone: "info" | "success" | "warning";
  updatedAt: string;
}

export const adminKeys = {
  directory: (params: object) => ["admin-tools", "directory", params] as const,
  details: (id: number) => ["admin-tools", "details", id] as const,
  announcement: ["announcement"] as const,
};
