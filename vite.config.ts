import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { port: 5190, host: true, proxy: { '/ws': { target: 'ws://localhost:3010', ws: true }, '/lk': { target: 'http://localhost:3010', ws: true }, '/api': { target: 'http://localhost:3010' } } },
  build: { chunkSizeWarningLimit: 1800 },
});
