import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed } from './seed.js';
import { api } from './routes.js';
import { accounts } from './accounts.js';
import { services } from './services/routes.js';
import { admin } from './admin.js';
seed();
const app = express(),
  root = fileURLToPath(new URL('../', import.meta.url));
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/admin', (req, res) => res.sendFile(path.join(root, 'public', 'admin.html')));
app.use('/api/admin', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
}, admin);
app.use(
  '/api',
  (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD'].includes(req.method) &&
      req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host
    )
      return res.sendStatus(403);
    next();
  },
  api,
  accounts,
  services,
);
app.use('/shared', express.static(path.join(root, 'shared')));
app.use(express.static(path.join(root, 'public')));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err.message);
  res.status(err.status || 500).json({ error: err.status ? err.code || 'invalid' : 'server' });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => console.log('Haazri Diary running at http://localhost:' + port));
