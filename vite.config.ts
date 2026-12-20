import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);
// Next to the package's entry (its `exports` map doesn't list the .wasm itself).
const RAPIER_WASM = join(dirname(require.resolve('@dimforge/rapier3d-compat')), 'rapier_wasm3d_bg.wasm');
/** The compat build's `init()`: `X.toByteArray("<3 MB of base64>").buffer`, decoded at start. */
const INLINED_WASM = /[A-Za-z_$][\w$]*\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/;

/**
 * Ship Rapier's WebAssembly as one `.wasm` asset instead of the compat build's inlined base64.
 *
 * The compat package embeds the 3 MB module as a base64 string, which Vite copies into the main
 * bundle and again into the win-probability worker: 4.1 MB of each, downloaded twice, decoded on
 * every worker start. This swaps the literal for a `fetch` of the package's own `.wasm` file, which
 * Vite emits once (hashed, shared by both bundles, cached by the browser) and which
 * `WebAssembly.instantiateStreaming` compiles while it downloads (Chrome also caches the compiled
 * module). The bytes are the package's, checked equal to the literal at build time, so the physics
 * is the same bit for bit. Node (tests, tools) keeps the untouched module.
 */
function rapierWasmAsset(): Plugin {
  return {
    name: 'outliersim:rapier-wasm-asset',
    apply: () => !process.env.VITEST,
    transform(code, id) {
      if (!id.includes('rapier3d-compat') || !code.includes('toByteArray("AGFzbQ')) return null;
      const m = INLINED_WASM.exec(code);
      if (!m) throw new Error(`rapier-wasm-asset: the inlined module in ${id} has another shape`);
      if (!Buffer.from(m[1]!, 'base64').equals(readFileSync(RAPIER_WASM)))
        throw new Error('rapier-wasm-asset: the inlined module differs from rapier_wasm3d_bg.wasm');
      const start = m.index;
      const end = start + m[0].length;
      return {
        code:
          `import __rapierWasmUrl from ${JSON.stringify(RAPIER_WASM + '?url')};\n` +
          code.slice(0, start) +
          'fetch(__rapierWasmUrl)' +
          code.slice(end),
        map: null,
      };
    },
  };
}

// `base` is set by the Pages workflow (repo subpath); local dev uses '/'.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [rapierWasmAsset()],
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  // Serve Rapier unbundled in dev, so the plugin above sees its source.
  optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
  // The win-probability worker (src/ui/montecarlo.worker.ts) is an ES module worker.
  worker: { format: 'es', plugins: () => [rapierWasmAsset()] },
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
