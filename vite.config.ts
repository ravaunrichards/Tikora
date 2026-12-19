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
    // Raise Vite's advisory threshold to 1 MB; this does not affect runtime behavior.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        tikora: resolve(process.cwd(), 'Tikora.html'),
      },
    },
  },
})
