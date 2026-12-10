import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // An explicit (empty) PostCSS config stops Vite from picking up configs in parent folders.
  css: {
    postcss: {},
  },
  server: {
    port: 5173,
    strictPort: true,
    // In development the client calls /api/... and Vite forwards it to the Express API,
    // so the browser sees one origin and cookies work without extra CORS setup.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
