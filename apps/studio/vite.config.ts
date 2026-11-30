import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@calligraphy-engine/engine': fileURLToPath(new URL('../../packages/engine/src/index.ts', import.meta.url)) } },
});
