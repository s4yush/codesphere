import { mkdirSync, writeFileSync } from 'node:fs';

const site = (process.env.VITE_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const pages = ['/', '/problems', '/leaderboard', '/login', '/register', '/app', '/privacy', '/terms', '/delete-account'];
const today = new Date().toISOString().slice(0, 10);

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((path) => `  <url><loc>${site}${path}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;

const robots = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /dashboard
Disallow: /submissions
Disallow: /discuss
Disallow: /roadmap
Disallow: /mock
Disallow: /settings
Disallow: /welcome
Disallow: /admin
Disallow: /u/
Disallow: /reset-password
Disallow: /verify-email
Disallow: /forgot-password

Sitemap: ${site}/sitemap.xml
`;

mkdirSync('public', { recursive: true });
writeFileSync('public/sitemap.xml', sitemap);
writeFileSync('public/robots.txt', robots);
