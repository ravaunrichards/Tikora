import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  build: {
    // The current production entry bundle is approximately 2.06 MB.
    // Keep a realistic warning threshold while the bundle is split into
    // smaller, route-level chunks in a separate performance pass.
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        tikora: resolve(process.cwd(), 'Tikora.html'),
      },
    },
  },
})
