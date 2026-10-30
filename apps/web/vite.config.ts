import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(__dirname),
  publicDir: path.resolve(__dirname, 'public'),
  resolve: { alias: { '@schedule': path.resolve(__dirname, '../../packages/schedule/src') } },
  build: { outDir: path.resolve(__dirname, '../../dist'), emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
  server: { port: 8767, host: '127.0.0.1' },
});
