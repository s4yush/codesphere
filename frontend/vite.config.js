import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const siteUrl = (process.env.VITE_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'site-url',
      // Must run before Vite resolves asset URLs, which fails on the raw placeholder.
      transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl) }
    }
  ],
  build: { sourcemap: false, target: 'es2020' },
  server: { port: 3000, proxy: { '/api': 'http://localhost:8080' } }
});
