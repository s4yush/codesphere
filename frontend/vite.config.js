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
  build: {
    sourcemap: false,
    target: 'es2020',
    // Flags stay files of their own. Inside the code, every visitor would load all 250.
    assetsInlineLimit: (file) => (file.includes('country-flag-icons') ? false : undefined)
  },
  server: { port: 3000, proxy: { '/api': 'http://localhost:8080' } }
});
