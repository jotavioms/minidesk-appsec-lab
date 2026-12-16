const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

export function requireAllowedOrigin(allowedOrigin) {
  return function checkOrigin(req, res, next) {
    if (safeMethods.includes(req.method)) return next();

    const origin = req.get('Origin');
    if (!origin || origin === 'null' || origin !== allowedOrigin) {
      return res.status(403).json({ error: 'Origem da requisição não permitida.' });
    }

    next();
  };
}

export function requireCsrfToken(req, res, next) {
  if (safeMethods.includes(req.method)) return next();

  const token = req.get('X-CSRF-Token');
  if (!token || token !== req.session.csrfToken) {
    return res.status(403).json({ error: 'Token CSRF inválido.' });
  }

  next();
}
