import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { config } from './env.js';
import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import consoleRoutes from './routes/console.js';
import staffRoutes from './routes/staff.js';
import publicRoutes from './routes/public.js';
import { HttpError } from './lib/util.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'web', 'dist');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'img-src': ["'self'", 'data:', 'blob:'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'connect-src': ["'self'"],
      'media-src': ["'self'", 'blob:']
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());

app.get('/healthz', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
});

app.use('/api/auth', authRoutes);
app.use('/api/console', consoleRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '7d', setHeaders: (res, p) => { if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const known = err instanceof HttpError;
  const status = known ? err.status : err.type === 'entity.parse.failed' ? 400 : 500;
  if (!known && status >= 500) console.error(err);
  res.status(status).json({ error: known ? err.code : status === 400 ? 'bad_json' : 'server_error', message: known ? err.message : 'حدث خطأ غير متوقع. حاول مرة أخرى.' });
});

app.listen(config.port, () => console.log('Talla listening on :' + config.port));
