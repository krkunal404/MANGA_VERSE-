import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development, Vite proxies /api to the backend so the browser only ever
// talks to one origin (same as Nginx does in production).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.VITE_DEV_BACKEND_URL || 'http://localhost:5000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: { '/api': { target: backend, changeOrigin: true } },
    },
  };
});
