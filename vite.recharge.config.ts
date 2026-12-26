import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist-recharge',
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL('./recharge/index.html', import.meta.url)),
    },
  },
});
