import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const siteUrl = (process.env.VITE_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export default defineConfig(({ mode }) => ({
  resolve: { alias: { '#native': here(mode === 'app' ? '../mobile/src/native.js' : './src/native.js') } },
  plugins: [
    react(),
    {
      name: 'site-url',
      // Must run before Vite resolves asset URLs, which fails on the raw placeholder.
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => {
          const page = html.replaceAll('%SITE_URL%', siteUrl);
          // An app does not zoom in when a text field is touched.
          return mode === 'app' ? page.replace('initial-scale=1', 'initial-scale=1, maximum-scale=1') : page;
        }
      }
    }
  ],
  build: {
    sourcemap: false,
    target: 'es2020',
    // Flags stay files of their own. Inside the code, every visitor would load all 250.
    assetsInlineLimit: (file) => (file.includes('country-flag-icons') ? false : undefined)
  },
  server: { port: 3000, proxy: { '/api': 'http://localhost:8080' } }
}));
