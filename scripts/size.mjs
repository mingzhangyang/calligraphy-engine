import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { Buffer } from 'node:buffer';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../packages/engine/dist/', import.meta.url));
function modules(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? modules(path) : path.endsWith('.js') ? [path] : [];
  });
}
const paths = modules(root).sort();
const bytes = Buffer.concat(paths.map(path => readFileSync(path)));
console.log(`Engine ESM: ${bytes.length} bytes; gzip: ${gzipSync(bytes, { level: 9 }).length} bytes (${paths.length} unminified modules concatenated; excludes source maps and declarations; not a bundled size)`);
