import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The frontend always talks to `/api/v1` on its own origin. In development the
// Vite proxy forwards `/api` to the Express backend so the HttpOnly session
// cookie is same-origin from the browser's point of view.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
})
