import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

/**
 * Küçük, bağımlılıksız service worker üretimi:
 * public/ yerine src/sw-template.js okunur ve build çıktısındaki
 * tüm dosya adları önbellek listesine yazılır.
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'quest-garden-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).map((name) => `./${name}`);
      const precache = [...new Set(['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', ...files])];
      const version = Date.now().toString(36);
      const source = readFileSync('src/sw-template.js', 'utf8')
        .replace('__PRECACHE__', JSON.stringify(precache))
        .replace('__VERSION__', version);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorkerPlugin()],
  test: { environment: 'node', setupFiles: ['src/test-setup.ts'] },
} as never);
