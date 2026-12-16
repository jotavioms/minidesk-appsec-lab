import { randomBytes } from 'node:crypto';
import session from 'express-session';
import { rateLimit } from 'express-rate-limit';
import { requireCsrfToken } from './csrf.js';
import { verifyPassword } from './db.js';

const cookieName = 'minidesk.sid';

const loginRateLimit = {
  windowMs: 60 * 1000,
  maxRequestsPerIp: 20,
  maxFailuresPerAccount: 3,
  message: 'Muitas tentativas de login. Tente novamente mais tarde.',
};

function validateLoginFields(req, res, next) {
  const { login, password } = req.body ?? {};

  if (typeof login !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Informe usuário e senha.' });
  }

  next();
}

export function registerAuthentication(api, db, { isProduction }) {
  const findCredentials = db.prepare('SELECT id, password_hash FROM users WHERE login = ?');
  const findUser = db.prepare('SELECT id, login, role FROM users WHERE id = ?');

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

  const loginIpLimiter = rateLimit({
    windowMs: loginRateLimit.windowMs,
    limit: loginRateLimit.maxRequestsPerIp,
    message: { error: loginRateLimit.message },
  });

  const loginAccountLimiter = rateLimit({
    windowMs: loginRateLimit.windowMs,
    limit: loginRateLimit.maxFailuresPerAccount,
    keyGenerator: (req) => req.body.login.trim(),
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
    message: { error: loginRateLimit.message },
  });

  function authenticate(req, res, next) {
    const { login, password } = req.body;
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
  }

  api.post('/login', loginIpLimiter, validateLoginFields, loginAccountLimiter, authenticate);

  api.use(function loadAuthenticatedUser(req, res, next) {
    const user = req.session.userId && findUser.get(req.session.userId);
    if (!user) return res.status(401).json({ error: 'Entre para continuar.' });

    req.user = user;
    next();
  });
  api.use(requireCsrfToken);

  api.post('/logout', function logout(req, res, next) {
    req.session.destroy((error) => {
      if (error) return next(error);

      res.clearCookie(cookieName).status(204).end();
    });
  });

  api.get('/me', function getCurrentUser(req, res) {
    res.set('X-CSRF-Token', req.session.csrfToken);
    res.json(req.user);
  });
}
