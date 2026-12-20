import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/auth': 'http://127.0.0.1:8000',
      '/me': 'http://127.0.0.1:8000',
      '/communities': 'http://127.0.0.1:8000',
      '/threads': 'http://127.0.0.1:8000',
      '/replies': 'http://127.0.0.1:8000',
      '/thanks': 'http://127.0.0.1:8000',
      '/projects': 'http://127.0.0.1:8000',
      '/circles': { target: 'http://127.0.0.1:8000', ws: true },
      '/activities': 'http://127.0.0.1:8000',
      '/admin': 'http://127.0.0.1:8000',
      '/onboard': 'http://127.0.0.1:8000',
      '/profile': 'http://127.0.0.1:8000',
      '/reports': 'http://127.0.0.1:8000',
      '/blocks': 'http://127.0.0.1:8000',
      '/health': 'http://127.0.0.1:8000',
      '/ready': 'http://127.0.0.1:8000',
    },
  },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
});
