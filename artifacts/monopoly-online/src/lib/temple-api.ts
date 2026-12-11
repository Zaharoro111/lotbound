import { useQuery } from "@tanstack/react-query";
import { useGetCurrentPlayer } from "@workspace/api-client-react";
import { adminFetch } from "@/lib/admin-api";

/** Client for routes/temple.ts on the server. */
export type TempleOutcome = "blessing" | "curse";

export interface TempleEffect {
  kind: TempleOutcome;
  until: string;
}

export interface TempleOffering {
  id: number;
  username: string;
  gems: number;
  outcome: TempleOutcome;
  hours: number;
  expiresAt: string;
  createdAt: string;
}

export interface TempleOverview {
  effect: TempleEffect | null;
  gems: number;
  recent: TempleOffering[];
  mine: TempleOffering[];
}

export const TEMPLE_KEY = ["temple"] as const;

export const fetchTemple = () => adminFetch<TempleOverview>("/temple");

export const offerToTemple = (gems: number, requestId: string) =>
  adminFetch<{ offering: TempleOffering; effect: TempleEffect | null; player: unknown }>("/temple/offer", {
    method: "POST",
    body: { gems, requestId },
  });

/** The signed-in player's temple state; refreshed every minute so the badge drops off when time runs out. */
export function useTemple(enabled = true) {
  const { data: me } = useGetCurrentPlayer();
  return useQuery({
    queryKey: TEMPLE_KEY,
    queryFn: fetchTemple,
    enabled: enabled && !!me,
    refetchInterval: 60_000,
    staleTime: 15_000,
  });
}

export function activeEffect(effect: TempleEffect | null | undefined, now = Date.now()): TempleEffect | null {
  return effect && Date.parse(effect.until) > now ? effect : null;
}
