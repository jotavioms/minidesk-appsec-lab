import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/create-app.js';
import { initializeDatabase } from '../src/db.js';

const password = 'MiniDesk@2026!';
const fields = { title: 'Teclado com defeito', description: 'Algumas teclas falham.' };

async function startTestApp(context) {
  const db = new DatabaseSync(':memory:');
  let server;

  context.after(async () => {
    try {
      if (server?.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) reject(error);
            else resolve();
          });
        });
      }
    } finally {
      db.close();
    }
  });

  initializeDatabase(db);
  server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');

  return { db, server };
}

async function signIn(server, login) {
  const agent = request.agent(server);

  await agent.post('/api/login').send({ login, password }).expect(200);

  return agent;
}

test('autentica, recupera a conta da sessão e encerra a sessão no logout', async (context) => {
  const { server } = await startTestApp(context);

  const visitor = request(server);

  await visitor.get('/api/tickets').expect(401);
  await visitor.post('/api/login').send({ login: 'ana', password: 'incorreta' }).expect(401);

  const ana = await signIn(server, 'ana');
  const { body } = await ana.get('/api/me').expect(200);

  assert.deepEqual(Object.keys(body).sort(), ['id', 'login', 'role']);
  assert.equal(body.login, 'ana');

  await ana.post('/api/logout').expect(204);
  await ana.get('/api/me').expect(401);
});

test('colaborador cria, visualiza e edita seu chamado', async (context) => {
  const { server } = await startTestApp(context);

  const ana = await signIn(server, 'ana');
  const { body: account } = await ana.get('/api/me').expect(200);
  const { body: ticket } = await ana.post('/api/tickets').send(fields).expect(201);

  assert.equal(ticket.owner_id, account.id);
  assert.equal(ticket.status, 'aberto');

  const path = `/api/tickets/${ticket.id}`;

  await ana.get(path).expect(200, ticket);
  await ana.patch(path).send({ ...fields, title: 'Teclado substituído' }).expect(200);

  const { body: updated } = await ana.get(path).expect(200);

  assert.equal(updated.title, 'Teclado substituído');
});

test('cada colaborador lista seus próprios chamados', async (context) => {
  const { server } = await startTestApp(context);

  const ana = await signIn(server, 'ana');
  const bruno = await signIn(server, 'bruno');

  const { body: anaTickets } = await ana.get('/api/tickets').expect(200);
  const { body: brunoTickets } = await bruno.get('/api/tickets').expect(200);

  assert.equal(anaTickets.length, 1);
  assert.equal(brunoTickets.length, 1);
  assert.notEqual(anaTickets[0].owner_id, brunoTickets[0].owner_id);
});

test('administrador consulta a fila, encerra chamado e impede novas edições pelo proprietário', async (context) => {
  const { server } = await startTestApp(context);

  const admin = await signIn(server, 'admin');
  const ana = await signIn(server, 'ana');

  const { body: queue } = await admin.get('/api/tickets').expect(200);
  const { body: [owned] } = await ana.get('/api/tickets').expect(200);

  assert.equal(queue.length, 2);

  const path = `/api/tickets/${owned.id}`;

  await admin.get(path).expect(200, owned);
  await admin.post(`${path}/close`).expect(200);

  const { body: closed } = await ana.get(path).expect(200);

  assert.equal(closed.status, 'encerrado');

  await ana.patch(path).send(fields).expect(409);
  await admin.post(`${path}/close`).expect(409);
});

test('reinicialização mantém contas e alterações aos chamados iniciais', async (context) => {
  const { db } = await startTestApp(context);

  db.prepare('UPDATE tickets SET status = ?').run('encerrado');
  initializeDatabase(db);

  assert.equal(db.prepare('SELECT count(*) AS total FROM users').get().total, 3);

  const tickets = db.prepare('SELECT status FROM tickets').all();

  assert.equal(tickets.length, 2);
  assert.ok(tickets.every(({ status }) => status === 'encerrado'));
});

test('reinicialização troca senhas anteriores sem alterar senhas personalizadas', async (context) => {
  const { db, server } = await startTestApp(context);

  const previous = 'BoasVindas2026!';
  const original = 'MiniDesk-Local-24';
  const custom = 'SenhaLocalPersonalizada!';
  const salt = 'a5b801d9f4d701ce31b8b70c984cff1a';
  const setPassword = db.prepare('UPDATE users SET password_hash = ? WHERE login = ?');
  const customHash = `${salt}:${scryptSync(custom, salt, 64).toString('hex')}`;

  setPassword.run(`${salt}:${scryptSync(previous, salt, 64).toString('hex')}`, 'ana');
  setPassword.run(`${salt}:${scryptSync(original, salt, 64).toString('hex')}`, 'admin');
  setPassword.run(customHash, 'bruno');

  initializeDatabase(db);

  await signIn(server, 'ana');
  await signIn(server, 'admin');
  await request(server).post('/api/login').send({ login: 'ana', password: previous }).expect(401);

  assert.equal(db.prepare('SELECT password_hash FROM users WHERE login = ?').get('bruno').password_hash, customHash);
});
