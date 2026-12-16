import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from './create-app.js';
import { dbPath } from './db.js';

if (!existsSync(dbPath)) {
  console.error('Execute npm run init-db antes de iniciar o MiniDesk.');
  process.exit(1);
}

const db = new DatabaseSync(dbPath, { timeout: 5000 });
const port = Number(process.env.PORT ?? 3000);
const allowedOrigin = process.env.APP_ORIGIN ?? `http://127.0.0.1:${port}`;
const isProduction = process.env.NODE_ENV === 'production';
const app = createApp(db, { allowedOrigin, isProduction });

const server = app.listen(port, '127.0.0.1', () => {
  console.log('MiniDesk em http://127.0.0.1:%d', server.address().port);
});
