import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// One page; React Router handles / and /chat in the browser.
export default defineConfig({
  plugins: [react()],
  // In dev, Vite serves the app and forwards API calls to the Express server.
  server: { proxy: { '/api': 'http://localhost:3002' } },
  // npm test: components render in a pretend browser (jsdom); setup fills in what jsdom lacks.
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.js'] },
})
