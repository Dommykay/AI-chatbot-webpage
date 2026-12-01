import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Two separate pages, like Express serves them: / (Welcome) and /chat (Chat).
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'chat-page-url',
      // In dev, map /chat to chat.html the same way Express does.
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === '/chat') req.url = '/chat.html';
          next();
        });
      },
    },
  ],
  appType: 'mpa',
  build: { rollupOptions: { input: { index: 'index.html', chat: 'chat.html' } } },
  // In dev, Vite serves the pages and forwards API calls to the Express server.
  server: { proxy: { '/api': 'http://localhost:3002' } },
})
