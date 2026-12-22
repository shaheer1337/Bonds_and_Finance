import { tmpdir } from 'node:os'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// OneDrive locks files inside node_modules/.vite while it syncs, which stops
// the dev server. Keep Vite's cache in the local temp folder instead.
export default defineConfig({
  plugins: [react()],
  // Relative links, so the build also works in a subfolder such as GitHub Pages.
  base: './',
  cacheDir: join(tmpdir(), 'plain-bond-vite'),
})
