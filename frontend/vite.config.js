import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const siteUrl = (process.env.VITE_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'site-url',
      transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl)
    }
  ],
  build: { sourcemap: false, target: 'es2020' },
  server: { port: 3000, proxy: { '/api': 'http://localhost:8080' } }
});
