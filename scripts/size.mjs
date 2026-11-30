import { URL } from "node:url";
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const bytes = readFileSync(new URL('../packages/engine/dist/index.js', import.meta.url));
console.log(`Engine ESM: ${bytes.length} bytes; gzip: ${gzipSync(bytes, { level: 9 }).length} bytes (unminified, excludes source map and declarations)`);
