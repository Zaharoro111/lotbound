/**
 * A VIP host can attach a music album to a room. Only links to YouTube (and YouTube Music)
 * playlists, Spotify albums/playlists and SoundCloud sets are accepted; the link is reduced
 * to a provider and an id, and the player embed URL is rebuilt from those on the client,
 * so no arbitrary address is ever embedded.
 */
export type MusicAlbum = {
  provider: "youtube" | "spotify" | "soundcloud";
  /** youtube: playlist id; spotify: "album/<id>" or "playlist/<id>"; soundcloud: "<user>/sets/<slug>". */
  id: string;
  /** Canonical link to the album, rebuilt from the id. */
  url: string;
  /** true: the host plays it for everyone (YouTube only); otherwise each player alone. */
  shared?: boolean;
};

const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);
const SC_SLUG = /^[a-z0-9_-]{1,100}$/i;

export function parseMusicAlbumUrl(raw: string): MusicAlbum | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase();

  if (YT_HOSTS.has(host)) {
    const list = u.searchParams.get("list");
    // "RD…" lists are YouTube's endless auto-mixes, which cannot be embedded.
    if (!list || !/^[A-Za-z0-9_-]{10,64}$/.test(list) || list.startsWith("RD")) return null;
    return { provider: "youtube", id: list, url: `https://www.youtube.com/playlist?list=${list}` };
  }

  if (host === "open.spotify.com") {
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts[0]?.startsWith("intl-")) parts.shift();
    const [kind, id] = parts;
    if ((kind !== "album" && kind !== "playlist") || !id || !/^[A-Za-z0-9]{22}$/.test(id)) return null;
    return { provider: "spotify", id: `${kind}/${id}`, url: `https://open.spotify.com/${kind}/${id}` };
  }

  if (host === "soundcloud.com" || host === "www.soundcloud.com" || host === "m.soundcloud.com") {
    const [user, sets, slug] = u.pathname.split("/").filter(Boolean);
    if (!user || sets !== "sets" || !slug || !SC_SLUG.test(user) || !SC_SLUG.test(slug)) return null;
    const id = `${user}/sets/${slug}`;
    return { provider: "soundcloud", id, url: `https://soundcloud.com/${id}` };
  }

  return null;
}
