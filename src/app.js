import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import { rateLimit } from 'express-rate-limit';
import { verifyPassword } from './db.js';

const cookieName = 'minidesk.sid';
const collaborator = 'colaborador';
const administrator = 'administrador';
const ticketColumns = 'id, owner_id, title, description, status';

function validateLoginFields(req, res, next) {
  const { login, password } = req.body ?? {};

  if (typeof login !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Informe usuário e senha.' });
  }

  next();
}

function readTicketFields(body) {
  if (typeof body?.title !== 'string' || typeof body?.description !== 'string') return null;
  const title = body.title.trim();
  const description = body.description.trim();
  if (!title || title.length > 120 || !description || description.length > 2000) return null;
  return { title, description };
}

export function createApp(db, { allowedOrigin, isProduction }) {
  const app = express();
  const api = express.Router();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (isProduction && !req.secure) {
      return res.status(403).json({
        error: 'Conexão HTTPS obrigatória.',
      });
    }
    next();
  });
  app.use('/api', api);
  app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use((req, res, next) => {
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (safeMethods.includes(req.method)) {
      return next();
    }
    const origin = req.get('Origin');
    if (!origin || origin === 'null' || origin !== allowedOrigin) {
      return res.status(403).json({
        error: 'Origem da requisição não permitida.',
      });
    }
    next();
  });
  api.use(express.json({ limit: '16kb' }));
  api.use(session({
    name: cookieName,
    secret: randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'strict',
      secure: isProduction,
    },
  }));

  const findCredentials = db.prepare('SELECT id, password_hash FROM users WHERE login = ?');
  const findUser = db.prepare('SELECT id, login, role FROM users WHERE id = ?');
  const listAll = db.prepare(`SELECT ${ticketColumns} FROM tickets ORDER BY id DESC`);
  const listOwned = db.prepare(`SELECT ${ticketColumns} FROM tickets WHERE owner_id = ? ORDER BY id DESC`);
  const findTicket = db.prepare(`SELECT ${ticketColumns} FROM tickets WHERE id = ?`);
  const findOwned = db.prepare(`SELECT ${ticketColumns} FROM tickets WHERE id = ? AND owner_id = ?`);
  const insertTicket = db.prepare(`
    INSERT INTO tickets (owner_id, title, description) VALUES (?, ?, ?)
    RETURNING ${ticketColumns}
  `);
  const editOwned = db.prepare(`
    UPDATE tickets SET title = ?, description = ?
    WHERE id = ? AND owner_id = ? AND status = 'aberto'
    RETURNING ${ticketColumns}
  `);
  const closeTicket = db.prepare(`
    UPDATE tickets SET status = 'encerrado'
    WHERE id = ? AND status = 'aberto'
    RETURNING ${ticketColumns}
  `);

  const loginIpLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    message: {
      error: 'Muitas tentativas de login. Tente novamente mais tarde.',
    },
  });

  const loginAccountLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 3,
    keyGenerator: (req) => req.body.login.trim(),
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
    message: {
      error: 'Muitas tentativas de login. Tente novamente mais tarde.',
    },
  });

  api.post('/login', loginIpLimiter, validateLoginFields, loginAccountLimiter, (req, res, next) => {
    const { login, password } = req.body ?? {};
    const account = findCredentials.get(login.trim());
    if (!account || !verifyPassword(password, account.password_hash)) {
      return res.status(401).json({ error: 'Usuário ou senha inválidos.' });
    }
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.userId = account.id;
      req.session.csrfToken = randomBytes(32).toString('hex');
      req.session.save((saveError) => {
        if (saveError) return next(saveError);
        res.set('X-CSRF-Token', req.session.csrfToken);
        res.json(findUser.get(account.id));
      });
    });
  });

  api.use((req, res, next) => {
    const user = req.session.userId && findUser.get(req.session.userId);
    if (!user) return res.status(401).json({ error: 'Entre para continuar.' });
    req.user = user;
    next();
  });

  api.use((req, res, next) => {
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    const token = req.get('X-CSRF-Token');
    if (safeMethods.includes(req.method)) {
      return next();
    }
    if (!token || token !== req.session.csrfToken) return res.status(403).json({ error: 'Token CSRF inválido.' });
    next();
  });

  api.post('/logout', (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie(cookieName).status(204).end();
    });
  });

  api.get('/me', (req, res) => {
    res.set('X-CSRF-Token', req.session.csrfToken);
    res.json(req.user);
  });

  api.get('/tickets', (req, res) => {
    res.json(req.user.role === administrator ? listAll.all() : listOwned.all(req.user.id));
  });

  function requireRole(role) {
    return (req, res, next) => {
      if (req.user.role !== role) return res.status(403).json({ error: 'Ação não permitida.' });
      next();
    };
  }

  api.param('id', (req, res, next, value) => {
    const id = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: 'Identificador inválido.' });
    }
    req.ticketId = id;
    next();
  });

  api.get('/tickets/:id', (req, res) => {
    const ticket = req.user.role === administrator
      ? findTicket.get(req.ticketId)
      : findOwned.get(req.ticketId, req.user.id);
    if (!ticket) return res.status(404).json({ error: 'Chamado não encontrado.' });
    res.json(ticket);
  });
  api.post('/tickets', requireRole(collaborator), (req, res) => {
    const fields = readTicketFields(req.body);
    if (!fields) return res.status(400).json({ error: 'Informe título e descrição válidos.' });
    const ticket = insertTicket.get(req.user.id, fields.title, fields.description);
    res.status(201).location(`/api/tickets/${ticket.id}`).json(ticket);
  });
  api.patch('/tickets/:id', requireRole(collaborator), (req, res) => {
    const fields = readTicketFields(req.body);
    if (!fields) return res.status(400).json({ error: 'Informe título e descrição válidos.' });
    const ticket = editOwned.get(fields.title, fields.description, req.ticketId, req.user.id);
    if (ticket) return res.json(ticket);
    if (!findOwned.get(req.ticketId, req.user.id)) {
      return res.status(404).json({ error: 'Chamado não encontrado.' });
    }
    res.status(409).json({ error: 'O chamado está encerrado.' });
  });
  api.post('/tickets/:id/close', requireRole(administrator), (req, res) => {
    const ticket = closeTicket.get(req.ticketId);
    if (ticket) return res.json(ticket);
    if (!findTicket.get(req.ticketId)) return res.status(404).json({ error: 'Chamado não encontrado.' });
    res.status(409).json({ error: 'O chamado já está encerrado.' });
  });
  api.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  api.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Requisição muito grande.' });
    console.error(error);
    res.status(500).json({ error: 'Erro interno.' });
  });
  return app;
}
