import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// One page; React Router handles / and /chat in the browser.
export default defineConfig({
  plugins: [react()],
  // In dev, Vite serves the app and forwards API calls to the Express server.
  server: { proxy: { '/api': 'http://localhost:3002' } },
})
