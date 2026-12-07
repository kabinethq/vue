import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// `pnpm build:dist`: the prebuilt panel in `dist/` (see standalone/main.ts). Relative chunk URLs, so the same files
// work from a CDN or the app's own public folder.
export default defineConfig({
  plugins: [vue()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: 'standalone/main.ts',
      output: { entryFileNames: 'kabinet.js', chunkFileNames: 'chunks/[name]-[hash].js', assetFileNames: 'kabinet[extname]' },
    },
  },
})
