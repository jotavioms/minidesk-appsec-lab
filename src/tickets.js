const collaborator = 'colaborador';
const administrator = 'administrador';
const ticketColumns = 'id, owner_id, title, description, status';

function readTicketFields(body) {
  if (typeof body?.title !== 'string' || typeof body?.description !== 'string') {
    return null;
  }

  const title = body.title.trim();
  const description = body.description.trim();

  if (!title || title.length > 120 || !description || description.length > 2000) return null;

  return { title, description };
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) return res.status(403).json({ error: 'Ação não permitida.' });

    next();
  };
}

export function registerTicketRoutes(api, db) {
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

  api.param('id', function parseTicketId(req, res, next, value) {
    const id = Number(value);

    if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: 'Identificador inválido.' });
    }

    req.ticketId = id;
    next();
  });

  api.get('/tickets', function listTickets(req, res) {
    const tickets = req.user.role === administrator
      ? listAll.all()
      : listOwned.all(req.user.id);

    res.json(tickets);
  });

  api.get('/tickets/:id', function getTicket(req, res) {
    const ticket = req.user.role === administrator
      ? findTicket.get(req.ticketId)
      : findOwned.get(req.ticketId, req.user.id);

    if (!ticket) return res.status(404).json({ error: 'Chamado não encontrado.' });

    res.json(ticket);
  });

  api.post('/tickets', requireRole(collaborator), function createTicket(req, res) {
    const fields = readTicketFields(req.body);
    if (!fields) {
      return res.status(400).json({ error: 'Informe título e descrição válidos.' });
    }

    const ticket = insertTicket.get(req.user.id, fields.title, fields.description);
    res.status(201).location(`/api/tickets/${ticket.id}`).json(ticket);
  });

  api.patch('/tickets/:id', requireRole(collaborator), function updateTicket(req, res) {
    const fields = readTicketFields(req.body);
    if (!fields) {
      return res.status(400).json({ error: 'Informe título e descrição válidos.' });
    }

    const ticket = editOwned.get(fields.title, fields.description, req.ticketId, req.user.id);

    if (ticket) return res.json(ticket);
    if (!findOwned.get(req.ticketId, req.user.id)) {
      return res.status(404).json({ error: 'Chamado não encontrado.' });
    }

    res.status(409).json({ error: 'O chamado está encerrado.' });
  });

  api.post('/tickets/:id/close', requireRole(administrator), function finishTicket(req, res) {
    const ticket = closeTicket.get(req.ticketId);

    if (ticket) return res.json(ticket);
    if (!findTicket.get(req.ticketId)) return res.status(404).json({ error: 'Chamado não encontrado.' });

    res.status(409).json({ error: 'O chamado já está encerrado.' });
  });
}
