import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMusicAlbumUrl } from "./music-album";

test("accepts YouTube and YouTube Music playlist links", () => {
  assert.deepEqual(parseMusicAlbumUrl("https://music.youtube.com/playlist?list=OLAK5uy_kXyZ0123456789abcdefghijklmnop&si=x"), {
    provider: "youtube", id: "OLAK5uy_kXyZ0123456789abcdefghijklmnop",
    url: "https://www.youtube.com/playlist?list=OLAK5uy_kXyZ0123456789abcdefghijklmnop",
  });
  assert.equal(parseMusicAlbumUrl("https://www.youtube.com/watch?v=abc&list=PL1234567890abcdef")?.id, "PL1234567890abcdef");
  assert.equal(parseMusicAlbumUrl("https://youtu.be/abc?list=PL1234567890abcdef")?.provider, "youtube");
});

test("accepts Spotify albums/playlists and SoundCloud sets", () => {
  assert.equal(parseMusicAlbumUrl("https://open.spotify.com/intl-ru/album/4aawyAB9vmqN3uQ7FjRGTy?si=1")?.id, "album/4aawyAB9vmqN3uQ7FjRGTy");
  assert.equal(parseMusicAlbumUrl("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M")?.provider, "spotify");
  assert.equal(parseMusicAlbumUrl("https://soundcloud.com/some-artist/sets/winter-album")?.url, "https://soundcloud.com/some-artist/sets/winter-album");
});

test("rejects other links", () => {
  for (const bad of [
    "not a url", "javascript:alert(1)", "https://evil.example/playlist?list=PL1234567890abcdef",
    "https://www.youtube.com/watch?v=abc", "https://www.youtube.com/watch?v=abc&list=RDabc1234567890",
    "https://open.spotify.com/track/4aawyAB9vmqN3uQ7FjRGTy", "https://open.spotify.com/album/short",
    "https://soundcloud.com/artist/track-name", "https://www.youtube.com/playlist?list=PL<script>xxxxxxx",
  ]) assert.equal(parseMusicAlbumUrl(bad), null, bad);
});
