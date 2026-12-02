import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // loadEnv benar-benar membaca .env / .env.local (process.env TIDAK memuatnya)
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
    ],
    server: {
      port: 5174,
      proxy: {
        '/api': {
          target: env.VITE_BACKEND_URL ?? 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
  };
});
