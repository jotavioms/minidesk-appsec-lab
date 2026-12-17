import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, afterEach, test } from 'node:test';
import request from 'supertest';
import { createServer } from 'node:https';
import selfsigned from 'selfsigned';
import { createApp } from '../../src/create-app.js';
import { initializeDatabase } from '../../src/db.js';

let db;
let server;
const allowedOrigin = 'http://127.0.0.1:3000';
const password = 'MiniDesk@2026!';
const fields = { title: 'Teclado com defeito', description: 'Algumas teclas falham.' };

beforeEach(async () => {
  db = new DatabaseSync(':memory:');
  initializeDatabase(db);
  server = createApp(db, { allowedOrigin }).listen(0, '127.0.0.1');
  await once(server, 'listening');
});
afterEach(async () => {
  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => server.close((error) => {
        if (error) reject(error);
        else resolve();
      }));
    }
  } finally {
    db.close();
  }
});

function createAgent() {
  return request.agent(server).set('Origin', allowedOrigin);
}

async function signIn(login) {
  const agent = createAgent();
  const response = await agent.post('/api/login').send({ login, password }).expect(200);
  const csrfToken = response.headers['x-csrf-token'];

  assert.ok(csrfToken);

  agent.use((req) => {
    if (['POST', 'PATCH'].includes(req.method)) {
      req.set('X-CSRF-Token', csrfToken);
    }
  });

  return agent;
}

test('autentica, recupera a conta da sessão e encerra a sessão no logout', async () => {
  const visitor = createAgent();

  await visitor.get('/api/tickets').expect(401);
  await visitor.post('/api/login').send({ login: 'ana', password: 'incorreta' }).expect(401);

  const ana = await signIn('ana');
  const { body } = await ana.get('/api/me').expect(200);

  assert.deepEqual(Object.keys(body).sort(), ['id', 'login', 'role']);
  assert.equal(body.login, 'ana');

  await ana.post('/api/logout').expect(204);
  await ana.get('/api/me').expect(401);
});

test('usuário com senha inválida não é autenticado', async () => {
  const visitor = createAgent();

  await visitor.post('/api/login').send({ login: 'ana', password: 'incorreta' }).expect(401);
  await visitor.get('/api/me').expect(401);
});

test('cookie de sessão com assinatura inválida não autentica o usuário', async () => {
  const visitor = createAgent();

  const response = await visitor.post('/api/login').send({ login: 'ana', password }).expect(200);
  const cookie = response.headers['set-cookie']?.find(value => value.startsWith('minidesk.sid='));

  assert.ok(cookie);

  const [sessionCookie] = cookie.split(';');

  await request(server).get('/api/me')
    .set('Cookie', sessionCookie)
    .expect(200, response.body);

  const [session, signature] = sessionCookie.split('.');

  assert.ok(signature);

  const invalidCookie = `${session}.assinatura-invalida`;

  await request(server).get('/api/me')
    .set('Cookie', invalidCookie)
    .expect(401, { error: 'Entre para continuar.' });
});

test('colaborador cria, visualiza e edita seu chamado', async () => {
  const ana = await signIn('ana');
  const { body: account } = await ana.get('/api/me').expect(200);
  const { body: ticket } = await ana.post('/api/tickets').send(fields).expect(201);

  assert.equal(ticket.owner_id, account.id);
  assert.equal(ticket.status, 'aberto');

  const path = `/api/tickets/${ticket.id}`;

  await ana.get(path).expect(200, ticket);
  await ana.patch(path).send({ ...fields, title: 'Teclado substituído' }).expect(200);

  const { body: updated } = await ana.get(path).expect(200);

  assert.equal(updated.title, 'Teclado substituído');
  assert.equal(updated.owner_id, account.id);
});

test('cada colaborador lista seus próprios chamados', async () => {
  const ana = await signIn('ana');
  const bruno = await signIn('bruno');
  const { body: anaAccount } = await ana.get('/api/me').expect(200);
  const { body: brunoAccount } = await bruno.get('/api/me').expect(200);
  const { body: anaTickets } = await ana.get('/api/tickets').expect(200);
  const { body: brunoTickets } = await bruno.get('/api/tickets').expect(200);

  assert.equal(anaTickets.length, 1);
  assert.equal(anaTickets[0].owner_id, anaAccount.id);
  assert.equal(brunoTickets.length, 1);
  assert.equal(brunoTickets[0].owner_id, brunoAccount.id);
  assert.notEqual(anaTickets[0].owner_id, brunoTickets[0].owner_id);
});

test('administrador consulta a fila e encerra chamado', async () => {
  const admin = await signIn('admin');
  const ana = await signIn('ana');
  const { body: queue } = await admin.get('/api/tickets').expect(200);
  const { body: [owned] } = await ana.get('/api/tickets').expect(200);

  assert.equal(queue.length, 2);

  const path = `/api/tickets/${owned.id}`;

  await admin.get(path).expect(200, owned);
  await admin.post(`${path}/close`).expect(200);

  const { body: closed } = await ana.get(path).expect(200);

  assert.equal(closed.status, 'encerrado');

  await admin.post(`${path}/close`).expect(409);
});

test('chamado encerrado não pode sofrer novas edições pelo proprietário', async () => {
  const admin = await signIn('admin');
  const ana = await signIn('ana');
  const { body: [owned] } = await ana.get('/api/tickets').expect(200);
  const path = `/api/tickets/${owned.id}`;
  const { body: before } = await admin.post(`${path}/close`).expect(200);
  const newFields = { title: 'Editado', description: 'Editado.' };

  await ana.patch(path).send(newFields).expect(409);

  const { body: after } = await ana.get(path).expect(200);

  assert.equal(after.title, before.title);
  assert.equal(after.description, before.description);
  assert.equal(after.status, 'encerrado');
});

test('colaborador não pode encerrar seu próprio chamado', async () => {
  const ana = await signIn('ana');
  const { body: account } = await ana.get('/api/me').expect(200);
  const { body: tickets } = await ana.get('/api/tickets').expect(200);

  assert.equal(tickets.length, 1);
  assert.equal(tickets[0].owner_id, account.id);
  assert.equal(tickets[0].status, 'aberto');

  const path = `/api/tickets/${tickets[0].id}`;

  await ana.post(`${path}/close`).expect(403, { error: 'Ação não permitida.' });

  const { body: ticket } = await ana.get(path).expect(200);

  assert.equal(ticket.status, 'aberto');
});

test('colaborador não pode consultar chamado de outro colaborador', async () => {
  const ana = await signIn('ana');
  const bruno = await signIn('bruno');
  const { body: brunoAccount } = await bruno.get('/api/me').expect(200);
  const { body: brunoTickets } = await bruno.get('/api/tickets').expect(200);

  assert.equal(brunoTickets.length, 1);
  assert.equal(brunoTickets[0].owner_id, brunoAccount.id);

  const path = `/api/tickets/${brunoTickets[0].id}`;

  await bruno.get(path).expect(200);
  await ana.get(path).expect(404, { error: 'Chamado não encontrado.' });
});

test('colaborador não pode editar chamado de outro colaborador', async () => {
  const ana = await signIn('ana');
  const bruno = await signIn('bruno');
  const { body: brunoAccount } = await bruno.get('/api/me').expect(200);
  const { body: brunoTickets } = await bruno.get('/api/tickets').expect(200);

  assert.equal(brunoTickets.length, 1);
  const before = brunoTickets[0];

  assert.equal(before.owner_id, brunoAccount.id);
  assert.equal(before.status, 'aberto');

  const path = `/api/tickets/${brunoTickets[0].id}`;
  const newFields = { title: 'Editado', description: 'Editado.' };

  await ana.patch(path).send(newFields).expect(404, { error: 'Chamado não encontrado.' });

  const { body: after } = await bruno.get(path).expect(200);

  assert.deepEqual(after, before);
});

test('reinicialização mantém contas e alterações aos chamados iniciais', () => {
  db.prepare('UPDATE tickets SET status = ?').run('encerrado');
  initializeDatabase(db);

  assert.equal(db.prepare('SELECT count(*) AS total FROM users').get().total, 3);

  const tickets = db.prepare('SELECT status FROM tickets').all();

  assert.equal(tickets.length, 2);
  assert.ok(tickets.every(({ status }) => status === 'encerrado'));
});

test('reinicialização troca senhas anteriores sem alterar senhas personalizadas', async () => {
  const previous = 'BoasVindas2026!';
  const original = 'MiniDesk-Local-24';
  const custom = 'SenhaLocalPersonalizada!';
  const salt = 'a5b801d9f4d701ce31b8b70c984cff1a';
  const setPassword = db.prepare('UPDATE users SET password_hash = ? WHERE login = ?');

  setPassword.run(`${salt}:${scryptSync(previous, salt, 64).toString('hex')}`, 'ana');
  setPassword.run(`${salt}:${scryptSync(original, salt, 64).toString('hex')}`, 'admin');

  const customHash = `${salt}:${scryptSync(custom, salt, 64).toString('hex')}`;

  setPassword.run(customHash, 'bruno');

  initializeDatabase(db);

  await signIn('ana');
  await signIn('admin');
  await createAgent().post('/api/login')
    .send({ login: 'ana', password: previous })
    .expect(401);

  assert.equal(
    db.prepare('SELECT password_hash FROM users WHERE login = ?').get('bruno').password_hash,
    customHash
  );
});

test('bloqueia novas requisições de login após 20 tentativas do mesmo IP', async () => {
  const visitor = createAgent();

  for (let i = 0; i < 20; i++) {
    await visitor.post('/api/login').send({}).expect(400);
  }

  const { body: message } = await visitor.post('/api/login').send({}).expect(429);

  assert.equal(message.error, 'Muitas tentativas de login. Tente novamente mais tarde.');
});

test('bloqueia novas tentativas de login da mesma conta após 3 falhas', async () => {
  const visitor = createAgent();

  for (let i = 0; i < 3; i++) {
    await visitor.post('/api/login').send({ login: 'ana', password: 'incorreta' }).expect(401);
  }

  await visitor.post('/api/login').send({ login: 'ana', password }).expect(429);
  await visitor.post('/api/login').send({ login: 'bruno', password }).expect(200);
});

test('login sem cabeçalho Origin é recusado', async () => {
  const visitor = request.agent(server);
  const { body: message } = await visitor.post('/api/login')
    .send({ login: 'ana', password })
    .expect(403);

  assert.equal(message.error, 'Origem da requisição não permitida.');

  await visitor.get('/api/me').expect(401);
});

test('login com Origin diferente da permitida é recusado', async () => {
  const visitor = request.agent(server);
  const { body: message } = await visitor.post('/api/login')
    .set('Origin', 'http://127.0.0.1:3001')
    .send({ login: 'ana', password })
    .expect(403);

  assert.equal(message.error, 'Origem da requisição não permitida.');

  await visitor.get('/api/me').expect(401);
});

test('login com Origin nulo é recusado', async () => {
  const visitor = request.agent(server);
  const { body: message } = await visitor.post('/api/login')
    .set('Origin', 'null')
    .send({ login: 'ana', password })
    .expect(403);

  assert.equal(message.error, 'Origem da requisição não permitida.');

  await visitor.get('/api/me').expect(401);
});

test('requisição autenticada sem token CSRF é recusada', async () => {
  const visitor = createAgent();

  await visitor.post('/api/login').send({ login: 'ana', password }).expect(200);

  const { body: message } = await visitor.post('/api/logout').expect(403);

  assert.equal(message.error, 'Token CSRF inválido.');

  await visitor.get('/api/me').expect(200);
});

test('requisição autenticada com token CSRF inválido é recusada', async () => {
  const visitor = createAgent();

  await visitor.post('/api/login').send({ login: 'ana', password }).expect(200);

  const { body: message } = await visitor.post('/api/logout')
    .set('X-CSRF-Token', 'invalido')
    .expect(403);

  assert.equal(message.error, 'Token CSRF inválido.');

  await visitor.get('/api/me').expect(200);
});

test('ambiente de produção recusa conexões HTTP', async () => {
  const productionApp = createApp(db, {
    allowedOrigin,
    isProduction: true,
  });
  const visitor = request(productionApp);
  const { body: indexMessage } = await visitor.get('/').expect(403);

  assert.equal(indexMessage.error, 'Conexão HTTPS obrigatória.');

  const { body: loginMessage } = await visitor.post('/api/login')
    .set('Origin', allowedOrigin)
    .send({ login: 'ana', password })
    .expect(403);

  assert.equal(loginMessage.error, 'Conexão HTTPS obrigatória.');
});

test('ambiente de produção emite o cookie com Secure quando utiliza HTTPS', async () => {
  const credentials = await selfsigned.generate(
    [{ name: 'commonName', value: 'localhost' }],
    { algorithm: 'sha256' }
  );
  const productionApp = createApp(db, {
    allowedOrigin: 'https://127.0.0.1:3000',
    isProduction: true,
  });
  const httpsServer = createServer({
    key: credentials.private,
    cert: credentials.cert,
  }, productionApp);
  const response = await request(httpsServer)
    .post('/api/login')
    .ca(credentials.cert)
    .set('Origin', 'https://127.0.0.1:3000')
    .send({ login: 'ana', password })
    .expect(200);
  const cookie = response.headers['set-cookie']?.find(value => value.startsWith('minidesk.sid='));

  assert.ok(cookie);

  const secureAttribute = cookie?.split('; ').slice(1).find(value => value === 'Secure');

  assert.equal(secureAttribute, 'Secure');
});
