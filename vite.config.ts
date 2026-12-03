import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

function rewriteRouteRequest(
  req: { url?: string },
  _res: unknown,
  next: () => void,
): void {
  const url = req.url ?? '';
  const path = url.split('?')[0];
  const query = url.includes('?') ? url.slice(url.indexOf('?')) : '';
  if (path === '/date' || path === '/date/') {
    req.url = `/date.html${query}`;
  } else if (path === '/color' || path === '/color/') {
    req.url = `/color.html${query}`;
  } else if (path === '/encode' || path === '/encode/') {
    req.url = `/encode.html${query}`;
  } else if (path === '/replace' || path === '/replace/') {
    req.url = `/replace.html${query}`;
  } else if (path === '/uuid' || path === '/uuid/') {
    req.url = `/uuid.html${query}`;
  } else if (path === '/ai-image-analyzer' || path === '/ai-image-analyzer/') {
    req.url = `/ai-image-analyzer.html${query}`;
  } else if (path === '/qrcode' || path === '/qrcode/') {
    req.url = `/qrcode.html${query}`;
  }
  next();
}

function multiPageRoutePlugin(): Plugin {
  return {
    name: 'multi-page-route',
    configureServer(server) {
      server.middlewares.use(rewriteRouteRequest);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteRouteRequest);
    },
  };
}

export default defineConfig({
  plugins: [react(), multiPageRoutePlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        date: fileURLToPath(new URL('./date.html', import.meta.url)),
        color: fileURLToPath(new URL('./color.html', import.meta.url)),
        encode: fileURLToPath(new URL('./encode.html', import.meta.url)),
        replace: fileURLToPath(new URL('./replace.html', import.meta.url)),
        uuid: fileURLToPath(new URL('./uuid.html', import.meta.url)),
        aiImageAnalyzer: fileURLToPath(new URL('./ai-image-analyzer.html', import.meta.url)),
        qrcode: fileURLToPath(new URL('./qrcode.html', import.meta.url)),
      },
    },
  },
  worker: {
    format: 'es',
  },
});
