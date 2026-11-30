import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests consume the SDK source, just as Studio's Vite config does during development.
export default defineConfig({
  resolve: { alias: { '@calligraphy-engine/engine': fileURLToPath(new URL('./packages/engine/src/index.ts', import.meta.url)) } },
});
