import { defineConfig } from 'vite';
import path from 'node:path';

// three/addons import 'three' (core + WebGLRenderer). The globe only needs core classes from them, so point
// those imports at three.core.js; the WebGL build then stays in the lazily loaded dive chunk.
const threeCoreForAddons = {
  name: 'three-core-for-addons',
  enforce: 'pre' as const,
  resolveId(id: string, importer?: string) {
    if (id === 'three' && importer && /three[\\/]examples[\\/]jsm[\\/](controls|tsl)/.test(importer)) {
      return path.resolve(__dirname, '../../node_modules/three/build/three.core.js');
    }
    return null;
  },
};

export default defineConfig({
  plugins: [threeCoreForAddons],
  root: path.resolve(__dirname),
  publicDir: path.resolve(__dirname, 'public'),
  resolve: { alias: { '@schedule': path.resolve(__dirname, '../../packages/schedule/src') } },
  build: { outDir: path.resolve(__dirname, '../../dist'), emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
  server: { port: 8767, host: '127.0.0.1' },
});
