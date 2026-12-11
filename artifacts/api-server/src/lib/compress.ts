import zlib from "node:zlib";
import type { NextFunction, Request, Response } from "express";

/** Bodies smaller than this are not worth compressing. */
const MIN_BYTES = 1024;

type Encoding = "br" | "gzip";

function pickEncoding(req: Request): Encoding | null {
  const accepted = String(req.headers["accept-encoding"] ?? "");
  if (/\bbr\b/.test(accepted)) return "br";
  if (/\bgzip\b/.test(accepted)) return "gzip";
  return null;
}

/**
 * Compresses JSON API responses (room states are ~10–16 KB of very repetitive
 * JSON and shrink several times). Uses Node's built-in zlib, no extra package.
 * Brotli runs at a fast quality level so the CPU cost per response stays small.
 */
export function compressJson(req: Request, res: Response, next: NextFunction): void {
  const encoding = pickEncoding(req);
  if (!encoding) {
    next();
    return;
  }
  const send = res.send.bind(res);
  res.send = ((body?: unknown) => {
    const type = String(res.getHeader("Content-Type") ?? "");
    if (
      res.headersSent ||
      res.getHeader("Content-Encoding") ||
      !type.includes("json") ||
      (typeof body !== "string" && !Buffer.isBuffer(body))
    ) {
      return send(body);
    }
    const raw = typeof body === "string" ? Buffer.from(body) : body;
    if (raw.length < MIN_BYTES) return send(body);
    const packed =
      encoding === "br"
        ? zlib.brotliCompressSync(raw, {
            params: {
              [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
              [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
            },
          })
        : zlib.gzipSync(raw, { level: 6 });
    res.setHeader("Content-Encoding", encoding);
    res.setHeader("Content-Length", packed.length);
    res.vary("Accept-Encoding");
    return send(packed);
  }) as Response["send"];
  next();
}

/** Something that live room updates can be written to. */
export type StreamWriter = { write: (chunk: string) => void; end: () => void };

/**
 * Opens a writer for a Server-Sent Events response. When the client accepts
 * gzip, one gzip stream is kept for the whole connection and flushed after each
 * event: later room states share most of their text with earlier ones, so each
 * update costs a few hundred bytes instead of ~10 KB. Set SSE_COMPRESSION=0 to
 * turn this off (for a proxy that buffers compressed streams).
 */
export function openEventStream(req: Request, res: Response): StreamWriter {
  const gzip = process.env["SSE_COMPRESSION"] !== "0" && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""));
  if (!gzip) {
    res.flushHeaders();
    return { write: (chunk) => void res.write(chunk), end: () => res.end() };
  }
  res.setHeader("Content-Encoding", "gzip");
  res.vary("Accept-Encoding");
  res.flushHeaders();
  const stream = zlib.createGzip({ level: 6, flush: zlib.constants.Z_SYNC_FLUSH });
  stream.pipe(res);
  stream.on("error", () => res.end());
  return {
    write: (chunk) => {
      stream.write(chunk);
    },
    end: () => stream.end(),
  };
}
