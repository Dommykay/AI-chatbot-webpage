import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // In dev, Vite serves the pages and forwards API calls to the Express server.
  server: { proxy: { '/api': 'http://localhost:3002' } },
})
