import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { PAGE_HEADERS } from './page-headers.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // An explicit (empty) PostCSS config stops Vite from picking up configs in parent folders.
  css: {
    postcss: {},
  },
  preview: { headers: PAGE_HEADERS },
  server: {
    port: 5173,
    strictPort: true,
    // In development the client calls /api/... and Vite forwards it to the Express API,
    // so the browser sees one origin and cookies work without extra CORS setup.
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:4000',
    },
  },
})
