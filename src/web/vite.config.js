import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  root: '.',
  base: './',
  build: {
    outDir: 'build',
    emptyOutDir: true,
    assetsDir: 'static',
  },
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:5030',
      '/hub': {
        target: 'http://localhost:5030',
        ws: true,
      },
      '/health': 'http://localhost:5030',
    },
  },
  css: {
    preprocessorOptions: {
      less: {
        math: 'always',
        javascriptEnabled: true,
        rewriteUrls: 'all',
        paths: [
          path.resolve(__dirname, 'node_modules'),
        ],
      },
    },
  },
  resolve: {
    alias: {
      // Semantic UI LESS files reference ../../theme.config which needs to
      // point to our custom theme.config in src/semantic-ui/
      '../../theme.config': path.resolve(__dirname, 'src/semantic-ui/theme.config'),
    },
  },
});
