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

const server = createApp(db).listen(port, '127.0.0.1', () => {
  console.log('MiniDesk em http://127.0.0.1:%d', server.address().port);
});
