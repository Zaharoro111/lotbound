/**
 * The server decides when a turn runs out, so countdowns must use the server's
 * clock, not the player's (which may be minutes off). The offset is estimated
 * once from the Date header of a tiny request; its 1-second resolution is
 * centred by adding half a second.
 */
let offsetMs = 0;
let started = false;

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function syncServerClock(): void {
  if (started) return;
  started = true;
  const sent = Date.now();
  fetch("/api/healthz", { cache: "no-store", credentials: "include" })
    .then((res) => {
      const received = Date.now();
      const header = res.headers.get("date");
      const server = header ? Date.parse(header) : NaN;
      if (Number.isFinite(server)) offsetMs = server + 500 - (sent + received) / 2;
    })
    .catch(() => {
      started = false;
    });
}
