import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";

/**
 * Serves the built game website from the same server as the API, for hosts
 * other than Replit (which serves the site itself). Enabled when STATIC_DIR
 * points at the frontend build (artifacts/monopoly-online/dist/public).
 *
 * - Files under /assets/ have a content hash in their name: cached for a year.
 * - index.html is never cached, so players get a new version right away.
 * - Pre-compressed .br / .gz copies (made at build time) are sent when the
 *   browser accepts them, so nothing is compressed per request.
 * - Any other page address returns index.html (the game routes in the browser).
 * - A folder with its own index.html (e.g. /how-to-play/) is served as that page.
 * - `pageMeta` can give a page its own link preview (title, description): used for
 *   table invite links, so a shared /game/<id> shows which table you are called to.
 */
export type PageMeta = { title: string; description: string; url: string; noindex?: boolean };

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Puts a page's own title, description and address into the site's index.html. */
export function withPageMeta(html: string, meta: PageMeta): string {
  const t = escapeHtml(meta.title), d = escapeHtml(meta.description), u = escapeHtml(meta.url);
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${u}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${d}$2`);
  if (meta.noindex) out = out.replace(/(<meta name="robots" content=")[^"]*(")/, `$1noindex, follow$2`);
  return out;
}
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".map": "application/json; charset=utf-8",
};

export function staticSite(rootDir: string, options: { pageMeta?: (pathname: string) => Promise<PageMeta | null> } = {}) {
  const root = path.resolve(rootDir);
  const indexFile = path.join(root, "index.html");
  if (!fs.existsSync(indexFile)) {
    throw new Error(`STATIC_DIR has no index.html: ${root}`);
  }

  function resolveFile(urlPath: string): string | null {
    let decoded: string;
    try {
      decoded = decodeURIComponent(urlPath);
    } catch {
      return null;
    }
    const file = path.resolve(root, "." + decoded);
    // Never serve anything outside the site folder.
    if (file !== root && !file.startsWith(root + path.sep)) return null;
    try {
      const stat = fs.statSync(file);
      if (stat.isFile()) return file;
      // A folder page such as /how-to-play/ (but not the site root, which is the game).
      const folderIndex = path.join(file, "index.html");
      return stat.isDirectory() && file !== root && fs.existsSync(folderIndex) ? folderIndex : null;
    } catch {
      return null;
    }
  }

  function send(req: Request, res: Response, file: string, cache: string) {
    const ext = path.extname(file).toLowerCase();
    res.setHeader("Content-Type", TYPES[ext] ?? "application/octet-stream");
    res.setHeader("Cache-Control", cache);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.vary("Accept-Encoding");
    const accepted = String(req.headers["accept-encoding"] ?? "");
    for (const [encoding, suffix] of [["br", ".br"], ["gzip", ".gz"]] as const) {
      if (new RegExp(`\\b${encoding}\\b`).test(accepted) && fs.existsSync(file + suffix)) {
        res.setHeader("Content-Encoding", encoding);
        res.sendFile(file + suffix, { headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream" } });
        return;
      }
    }
    res.sendFile(file);
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path === "/api" || req.path.startsWith("/api/")) return next();

    const file = resolveFile(req.path);
    if (file && file !== indexFile) {
      const immutable = req.path.startsWith("/assets/");
      send(req, res, file, immutable ? "public, max-age=31536000, immutable" : "public, max-age=3600");
      return;
    }
    // A missing file with an extension is a real 404, not a page of the game.
    if (!file && path.extname(req.path)) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    if (options.pageMeta) {
      options.pageMeta(req.path).then((meta) => {
        if (!meta) return send(req, res, indexFile, "no-cache");
        const html = withPageMeta(fs.readFileSync(indexFile, "utf8"), meta);
        res.setHeader("Cache-Control", "no-cache");
        res.type("html").send(html);
      }).catch(() => send(req, res, indexFile, "no-cache"));
      return;
    }
    send(req, res, indexFile, "no-cache");
  };
}
