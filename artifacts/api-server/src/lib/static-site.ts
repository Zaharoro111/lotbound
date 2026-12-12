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
 */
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

export function staticSite(rootDir: string) {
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
      return fs.statSync(file).isFile() ? file : null;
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
    send(req, res, indexFile, "no-cache");
  };
}
