// Writes .br and .gz copies of the built website's text files, so the server
// can send them as they are instead of compressing on every request.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(process.argv[2] ?? "dist/public");
const TEXT = /\.(html|js|css|svg|json|txt|xml|map)$/;
let count = 0;
let before = 0;
let after = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) walk(file);
    else if (TEXT.test(name) && statSync(file).size >= 1024) {
      const data = readFileSync(file);
      const br = zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
      writeFileSync(file + ".br", br);
      writeFileSync(file + ".gz", zlib.gzipSync(data, { level: 9 }));
      count++;
      before += data.length;
      after += br.length;
    }
  }
}

walk(root);
console.log(`precompressed ${count} files: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB (brotli)`);
