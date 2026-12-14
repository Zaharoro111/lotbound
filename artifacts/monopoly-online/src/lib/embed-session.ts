/**
 * When the game runs inside a game portal's frame (itch.io, Game Jolt, Newgrounds…), the
 * browser does not send our session cookie, because the page around the frame is another
 * site. Then the game keeps the signed session value the server hands out and sends it back
 * in a header on every request to our own API.
 */
const STORAGE_KEY = "lotbound-embed-session";
const HEADER = "X-Lotbound-Session";

export const isEmbedded: boolean = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true; // a cross-site parent cannot even be inspected
  }
})();

let memoryToken: string | null = null;
const readToken = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? memoryToken;
  } catch {
    return memoryToken; // storage can be blocked inside frames
  }
};
const saveToken = (value: string): void => {
  memoryToken = value;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* kept in memory for this visit */
  }
};

function isOwnApi(input: RequestInfo | URL): boolean {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try {
    const url = new URL(raw, window.location.href);
    return url.origin === window.location.origin && url.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

function installEmbedSession(): void {
  if (!isEmbedded || typeof window.fetch !== "function") return;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!isOwnApi(input)) return original(input, init);
    const token = readToken();
    if (token) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      headers.set(HEADER, token);
      init = { ...init, headers };
    }
    const response = await original(input, init);
    const issued = response.headers.get(HEADER);
    if (issued) saveToken(issued);
    return response;
  };
}

installEmbedSession();
