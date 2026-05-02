import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Any request that starts with /api will be sent to the local server
      '/api': {
        target: 'http://localhost:3000', // This is the default port for Vercel dev
        changeOrigin: true,
      }
    }
  }
})