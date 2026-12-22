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
import { expirePoints } from './lib/extras.js';
import { sweep } from './lib/automations.js';
import v1Routes from './routes/v1.js';
import adminRoutes from './routes/admin.js';
import aiRoutes from './routes/ai.js';
import { bootstrapAdmin } from './lib/platform.js';
import { i18nMiddleware } from './lib/i18n.js';
import { one } from './db.js';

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
app.use('/api/console/assets', express.json({ limit: '2.6mb' }));
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());
app.use('/api', i18nMiddleware);

app.get('/healthz', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
});

app.use('/api/auth', authRoutes);
app.use('/api/console', consoleRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/v1', v1Routes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '7d', setHeaders: (res, p) => { if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
  // customer pages open in the shop's language; the page reads it from a meta tag (no inline script, so the CSP stays strict)
  let html = null;
  const page = () => (html ??= fs.readFileSync(path.join(dist, 'index.html'), 'utf8'));
  app.get(['/c/:token', '/j/:slug'], async (req, res, next) => {
    try {
      const row = req.params.token
        ? await one('SELECT m.lang FROM customers c JOIN merchants m ON m.id = c.merchant_id WHERE c.card_token = $1', [req.params.token])
        : await one('SELECT lang FROM merchants WHERE slug = $1', [req.params.slug]);
      const lang = row?.lang === 'en' ? 'en' : 'ar';
      res.setHeader('Cache-Control', 'no-cache');
      res.type('html').send(page().replace('<head>', `<head>\n    <meta name="talla-shop-lang" content="${lang}">`));
    } catch (e) { next(e); }
  });
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const known = err instanceof HttpError;
  const status = known ? err.status : err.type === 'entity.parse.failed' ? 400 : 500;
  if (!known && status >= 500) console.error(err);
  res.status(status).json({ error: known ? err.code : status === 400 ? 'bad_json' : 'server_error', message: known ? err.message : 'حدث خطأ غير متوقع. حاول مرة أخرى.' });
});

app.listen(config.port, () => {
  console.log('Talla listening on :' + config.port);
  bootstrapAdmin().catch((e) => console.error('admin bootstrap failed', e.message));
});

// Background: clear points of long-inactive members (when a shop turns expiry on), hourly.
const runExpiry = () => expirePoints().then((n) => { if (n) console.log('expired points for ' + n + ' members'); }).catch((e) => console.error('expiry', e.message));
setTimeout(runExpiry, 20000);
setInterval(runExpiry, 60 * 60 * 1000).unref();
const runSweep = () => sweep().then((n) => { if (n) console.log('automations queued ' + n); }).catch((e) => console.error('sweep', e.message));
setTimeout(runSweep, 45000);
setInterval(runSweep, 60 * 60 * 1000).unref();
