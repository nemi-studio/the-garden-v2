import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// Independent output: never changes the full Garden build, public assets or routing.
export default defineConfig({
  root: fileURLToPath(new URL('./ambient', import.meta.url)),
  base: './',
  publicDir: 'public',
  server: { port: 5175, strictPort: true, fs: { allow: ['..'] } },
  build: {
    target: 'esnext',
    outDir: '../dist-ambient',
    emptyOutDir: true,
    manifest: true,
  },
})
