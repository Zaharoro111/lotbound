import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetRoomStateQueryKey } from "@workspace/api-client-react";
import { isEmbedded } from "@/lib/embed-session";

/**
 * Keeps the room state fresh from the server's live stream (Server-Sent
 * Events): every change is pushed the moment it is saved, instead of the page
 * asking twice a second. Returns whether the stream is currently connected, so
 * the caller can fall back to polling while it is not.
 */
export function useRoomStream(roomId: number): boolean {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Inside a portal frame the stream cannot carry the session; polling is used instead.
    if (!roomId || isEmbedded || typeof EventSource === "undefined") return;
    const key = getGetRoomStateQueryKey(roomId);
    const source = new EventSource(`/api/rooms/${roomId}/stream`, { withCredentials: true });

    source.onopen = () => setConnected(true);
    // The browser reconnects by itself; polling covers the gap.
    source.onerror = () => setConnected(false);
    source.addEventListener("state", (event) => {
      try {
        qc.setQueryData(key, JSON.parse((event as MessageEvent<string>).data));
        setConnected(true);
      } catch {
        void qc.invalidateQueries({ queryKey: key });
      }
    });
    source.addEventListener("gone", () => {
      source.close();
      setConnected(false);
      void qc.invalidateQueries({ queryKey: key });
    });

    return () => {
      source.close();
      setConnected(false);
    };
  }, [roomId, qc]);

  return connected;
}
