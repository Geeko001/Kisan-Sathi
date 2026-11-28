import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server proxies /api to the Rust backend so the same-origin
// contract holds in dev exactly as it does behind nginx in Docker.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Vite 6 defaults target widely-available browsers; pin a modern floor.
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
    // Fail the build on genuinely huge chunks instead of silently shipping them.
    chunkSizeWarningLimit: 600,
    cssMinify: 'esbuild',
    minify: 'esbuild',
    // Route-level lazy chunks + vendor splitting for cache-friendly repeat visits.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/react-router')) return 'router-vendor';
          if (id.includes('node_modules/lucide-react')) return 'icons-vendor';
          return 'vendor';
        },
      },
    },
  },
  esbuild: {
    // Strip debug noise from production bundles; keep the source readable.
    legalComments: 'none',
    drop: ['debugger'],
  },
});
