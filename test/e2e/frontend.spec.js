import { once } from 'node:events';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/create-app.js';
import { initializeDatabase } from '../../src/db.js';

let db;
let server;
const password = 'MiniDesk@2026!';
const anaTicketTitle = 'Acesso à pasta de projetos';
const brunoTicketTitle = 'Monitor sem imagem';

test.beforeEach(async ({ page }) => {
  db = new DatabaseSync(':memory:');
  initializeDatabase(db);

  server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const allowedOrigin = `http://127.0.0.1:${server.address().port}`;
  server.on('request', createApp(db, { allowedOrigin }));

  await page.goto(allowedOrigin);
});

test.afterEach(async () => {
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

async function signIn(page, login) {
  await page.getByLabel('Usuário').fill(login);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible();
}

async function signOut(page) {
  await page.getByRole('button', { name: 'Sair' }).click();

  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
}

test('colaborador acessa a lista de chamados após o login', async ({ page }) => {
  await signIn(page, 'ana');

  await expect(page.getByRole('heading', { name: 'Meus chamados' })).toBeVisible();
});

test('colaborador cria um chamado', async ({ page }) => {
  const title = 'Problema na impressora';
  const description = 'A impressora não está imprimindo.';

  await signIn(page, 'ana');

  await page.getByRole('button', { name: 'Novo chamado' }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Descrição').fill(description);
  await page.getByRole('button', { name: 'Salvar chamado' }).click();

  await expect(page.getByRole('status')).toHaveText('Chamado salvo.');

  await page.getByRole('button', { name: 'Voltar aos chamados' }).click();

  await expect(page.getByRole('button', { name: title })).toBeVisible();
});

test('colaborador edita seu chamado aberto', async ({ page }) => {
  const newTitle = 'Problema na impressora';
  const newDescription = 'A impressora não está imprimindo.';

  await signIn(page, 'ana');

  await page.getByRole('button', { name: anaTicketTitle }).click();

  const ticketHeading = page.getByRole('heading', { name: /^Chamado #\d+$/ });
  const originalHeading = await ticketHeading.textContent();

  await page.getByLabel('Título').fill(newTitle);
  await page.getByLabel('Descrição').fill(newDescription);
  await page.getByRole('button', { name: 'Salvar chamado' }).click();

  await expect(page.getByRole('status')).toHaveText('Chamado salvo.');

  await page.getByRole('button', { name: 'Voltar aos chamados' }).click();

  await page.getByRole('button', { name: newTitle }).click();

  await expect(ticketHeading).toHaveText(originalHeading);
  await expect(page.getByLabel('Título')).toHaveValue(newTitle);
  await expect(page.getByLabel('Descrição')).toHaveValue(newDescription);
});

test('administrador encerra um chamado aberto', async ({ page }) => {
  await signIn(page, 'admin');

  await page.getByRole('button', { name: brunoTicketTitle }).click();
  await expect(page.getByText('Status: aberto', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Encerrar chamado' }).click();
  await expect(page.getByRole('status')).toHaveText('Chamado encerrado.');

  await page.getByRole('button', { name: 'Voltar aos chamados' }).click();
  await page.getByRole('button', { name: brunoTicketTitle }).click();

  await expect(page.getByText('Status: encerrado', { exact: true })).toBeVisible();
});

test('usuário permanece na tela de login ao recarregar a página após sair', async ({ page }) => {
  await signIn(page, 'ana');
  await signOut(page);

  await page.reload();

  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sair' })).toBeHidden();
});

test('resposta pendente de um chamado não reabre o formulário após o logout', async ({ page }) => {
  await signIn(page, 'ana');

  const pendingTicket = Promise.withResolvers();
  await page.route('**/api/tickets/*', async (route) => {
    const response = await route.fetch();
    pendingTicket.resolve({ route, response });
  });

  const ticket = page.getByText(anaTicketTitle);
  await ticket.click();

  const { route, response } = await pendingTicket.promise;
  expect(response.status()).toBe(200);
  await expect(ticket).toBeDisabled();

  await signOut(page);
  await route.fulfill({ response });

  await expect(ticket).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await expect(page.getByLabel('Descrição')).toBeHidden();
});

test('colaborador consegue salvar alterações após recarregar a página', async ({ page }) => {
  const newDescription = 'Preciso de acesso de leitura à pasta de projetos.';

  await signIn(page, 'ana');
  await page.reload();

  await page.getByRole('button', { name: anaTicketTitle }).click();
  await page.getByLabel('Descrição').fill(newDescription);
  await page.getByRole('button', { name: 'Salvar chamado' }).click();

  await expect(page.getByRole('status')).toHaveText('Chamado salvo.');

  await page.reload();
  await page.getByRole('button', { name: anaTicketTitle }).click();

  await expect(page.getByLabel('Descrição')).toHaveValue(newDescription);
});

test('fila do administrador exibe marcação HTML no título como texto', async ({ page }) => {
  const title = 'Relatório com <strong>texto em destaque</strong>';

  await signIn(page, 'ana');

  await page.getByRole('button', { name: 'Novo chamado' }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Descrição').fill('A formatação do relatório está incorreta.');
  await page.getByRole('button', { name: 'Salvar chamado' }).click();

  await expect(page.getByRole('status')).toHaveText('Chamado salvo.');

  await signOut(page);
  await signIn(page, 'admin');

  const ticket = page.getByRole('button', { name: title });

  await expect(ticket).toBeVisible();
  await expect(ticket.locator('strong')).toHaveCount(0);
});

test('ações disponíveis no mesmo chamado respeitam o papel do usuário', async ({ page }) => {
  const save = page.getByRole('button', { name: 'Salvar chamado' });
  const close = page.getByRole('button', { name: 'Encerrar chamado' });

  await signIn(page, 'ana');
  await page.getByRole('button', { name: anaTicketTitle }).click();

  await expect(save).toBeVisible();
  await expect(close).toBeHidden();

  await signOut(page);
  await signIn(page, 'admin');
  await page.getByRole('button', { name: anaTicketTitle }).click();

  await expect(close).toBeVisible();
  await expect(save).toBeHidden();
  await expect(page.getByLabel('Título')).not.toBeEditable();
  await expect(page.getByLabel('Descrição')).not.toBeEditable();
});

test('troca de conta no mesmo navegador não exibe chamados do colaborador anterior', async ({ page }) => {
  await signIn(page, 'ana');

  await expect(page.getByText(anaTicketTitle)).toBeVisible();

  await signOut(page);
  await signIn(page, 'bruno');

  await expect(page.getByText(brunoTicketTitle)).toBeVisible();
  await expect(page.getByText(anaTicketTitle)).toBeHidden();
});
