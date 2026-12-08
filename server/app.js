// Builds the Express app. Kept separate from index.js so tests can start it on a random port.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { openDb } from './db.js';
import { publicRoutes } from './routes/public.js';
import { adminRoutes } from './routes/admin.js';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// content.json is re-read whenever it changes on disk, so the team can edit copy without a restart.
function contentLoader(file) {
  let cache = null, mtime = 0;
  return () => {
    const m = fs.statSync(file).mtimeMs;
    if (!cache || m !== mtime) { cache = JSON.parse(fs.readFileSync(file, 'utf8')); mtime = m; }
    return cache;
  };
}

export function createApp(config) {
  const repo = openDb(config.dbPath);
  const content = contentLoader(config.contentFile);
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', true);

  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (config.env === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  app.use('/api', publicRoutes({ config, repo, content }));
  app.use('/api/admin', adminRoutes({ config, repo, content }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

  app.use(express.static(config.publicDir, {
    extensions: ['html'],
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html') || filePath.endsWith('content.json')) res.setHeader('Cache-Control', 'no-cache');
      else res.setHeader('Cache-Control', config.env === 'production' ? 'public, max-age=86400' : 'no-cache');
      if (filePath.includes(`${path.sep}admin${path.sep}`)) res.setHeader('X-Robots-Tag', 'noindex');
    },
  }));

  app.use((_req, res) => res.status(404).sendFile(path.join(config.publicDir, '404.html')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return { app, repo };
}
