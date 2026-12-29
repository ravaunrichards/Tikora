import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const portalPackage = (name: string) => fileURLToPath(new URL(`./node_modules/${name}`, import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^react$/, replacement: portalPackage('react') },
      { find: /^react\/(.*)$/, replacement: `${portalPackage('react')}/$1` },
      { find: /^react-dom$/, replacement: portalPackage('react-dom') },
      { find: /^react-dom\/(.*)$/, replacement: `${portalPackage('react-dom')}/$1` },
      { find: /^@supabase\/supabase-js$/, replacement: portalPackage('@supabase/supabase-js') },
    ],
  },
  build: { outDir: 'dist', emptyOutDir: true },
})
