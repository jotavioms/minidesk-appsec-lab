import { randomBytes } from 'node:crypto';
import session from 'express-session';
import { verifyPassword } from './db.js';

const cookieName = 'minidesk.sid';

export function registerAuthentication(api, db) {
  const findCredentials = db.prepare('SELECT id, password_hash FROM users WHERE login = ?');
  const findUser = db.prepare('SELECT id, login, role FROM users WHERE id = ?');

  api.use(session({
    name: cookieName,
    secret: randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict' },
  }));

  api.post('/login', function login(req, res, next) {
    const { login, password } = req.body ?? {};

    if (typeof login !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Informe usuário e senha.' });
    }

    const account = findCredentials.get(login.trim());

    if (!account || !verifyPassword(password, account.password_hash)) {
      return res.status(401).json({ error: 'Usuário ou senha inválidos.' });
    }

    req.session.regenerate((error) => {
      if (error) return next(error);

      req.session.userId = account.id;

      req.session.save((saveError) => {
        if (saveError) return next(saveError);

        res.json(findUser.get(account.id));
      });
    });
  });

  api.use(function loadAuthenticatedUser(req, res, next) {
    const user = req.session.userId && findUser.get(req.session.userId);

    if (!user) return res.status(401).json({ error: 'Entre para continuar.' });

    req.user = user;
    next();
  });

  api.post('/logout', function logout(req, res, next) {
    req.session.destroy((error) => {
      if (error) return next(error);

      res.clearCookie(cookieName).status(204).end();
    });
  });

  api.get('/me', (req, res) => res.json(req.user));
}
