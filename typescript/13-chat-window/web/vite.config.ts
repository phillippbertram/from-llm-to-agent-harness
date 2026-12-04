import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The page and the endpoint are two programs. The dev server passes /chat on to the endpoint,
// so the browser talks to one address.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/chat': process.env.CHAT_URL ?? 'http://localhost:8787' },
  },
});
