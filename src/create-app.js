import { fileURLToPath } from 'node:url';
import express from 'express';
import { registerAuthentication } from './auth.js';
import { requireAllowedOrigin } from './csrf.js';
import { registerTicketRoutes } from './tickets.js';

const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

function requireHttps(req, res, next) {
  if (!req.secure) {
    return res.status(403).json({ error: 'Conexão HTTPS obrigatória.' });
  }

  next();
}

function handleApiError(error, _req, res, _next) {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido.' });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Requisição muito grande.' });
  }

  console.error(error);
  res.status(500).json({ error: 'Erro interno.' });
}

export function createApp(db, { allowedOrigin, isProduction = false }) {
  const app = express();
  const api = express.Router();

  app.disable('x-powered-by');
  if (isProduction) app.use(requireHttps);

  app.use('/api', api);
  app.use(express.static(publicDirectory));

  api.use(function disableCache(_req, res, next) {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.use(requireAllowedOrigin(allowedOrigin));
  api.use(express.json({ limit: '16kb' }));

  registerAuthentication(api, db, { isProduction });
  registerTicketRoutes(api, db);

  api.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  api.use(handleApiError);

  return app;
}
