import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// Two entry points:
//  - index.html  -> the React popup/options UI (chunks emitted under assets/)
//  - background  -> the service worker, pinned to a stable `background.js` so the
//                   manifest can reference it by a fixed name (no content hash).
// The worker is a module worker (manifest `"type": "module"`), which lets it share
// imports (shared.ts / storage.ts) with the UI instead of duplicating logic.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        blocked: fileURLToPath(new URL('./blocked.html', import.meta.url)),
        background: fileURLToPath(new URL('./src/background.ts', import.meta.url)),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
})
