// Test-only entry, same Vue compiler, aliases and production renderer as the exhibit.
// Serve its files from the existing preview: no second server or browser process.
import { build } from 'vite'
await build({
  base: './', logLevel: 'warn',
  build: { outDir: 'dist/fixture', rollupOptions: {input:'tests/embedded.html'} },
})
