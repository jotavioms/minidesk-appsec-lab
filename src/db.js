import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

export const dbPath = fileURLToPath(new URL('../data/minidesk.sqlite', import.meta.url));
const demoPassword = 'MiniDesk@2026!';
const previousDemoPasswords = ['BoasVindas2026!', 'MiniDesk-Local-24'];

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password, hash) {
  const [salt, key] = hash.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(key, 'hex'));
}

function createTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      login TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('colaborador', 'administrador'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'encerrado'))
    ) STRICT;
  `);
}

function seedDemoAccounts(db) {
  const findUser = db.prepare('SELECT id, password_hash FROM users WHERE login = ?');
  const updatePassword = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
  const insertUser = db.prepare('INSERT INTO users (login, password_hash, role) VALUES (?, ?, ?)');
  const insertTicket = db.prepare('INSERT INTO tickets (owner_id, title, description) VALUES (?, ?, ?)');

  const accounts = [
    {
      login: 'ana',
      role: 'colaborador',
      title: 'Acesso à pasta de projetos',
      description: 'Preciso de acesso à pasta compartilhada da equipe.',
    },
    {
      login: 'bruno',
      role: 'colaborador',
      title: 'Monitor sem imagem',
      description: 'O monitor da estação de trabalho parou de exibir imagem.',
    },
    { login: 'admin', role: 'administrador' },
  ];

  for (const { login, role, title, description } of accounts) {
    const existing = findUser.get(login);

    if (existing) {
      if (previousDemoPasswords.some((password) => verifyPassword(password, existing.password_hash))) {
        updatePassword.run(hashPassword(demoPassword), existing.id);
      }
      continue;
    }

    const { lastInsertRowid } = insertUser.run(login, hashPassword(demoPassword), role);
    if (title) insertTicket.run(lastInsertRowid, title, description);
  }
}

export function initializeDatabase(db) {
  db.exec('BEGIN IMMEDIATE');

  try {
    createTables(db);
    seedDemoAccounts(db);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath, { timeout: 5000 });
  try {
    initializeDatabase(db);
    console.log('Banco inicializado em %s', dbPath);
  } finally {
    db.close();
  }
}
