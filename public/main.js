import { ApiError } from './services/http-client.js';
import { fetchUser, signIn, signOut } from './services/session-service.js';
import {
  closeTicket,
  createTicket,
  fetchTicket,
  fetchTickets,
  updateTicket,
} from './services/ticket-service.js';
import { element, renderLogin, renderTicketForm, renderTicketList, showMessage } from './views.js';

const loginForm = element('login');
const ticketForm = element('ticket');
const saveButton = element('save');
const closeButton = element('close');
const createButton = element('create');
const backButton = element('back');
const logoutButton = element('logout');

function isUnauthorized(error) {
  return error instanceof ApiError && error.status === 401;
}

function runAction(button, action) {
  return async (event) => {
    event.preventDefault();
    button.disabled = true;
    showMessage();

    try {
      await action();
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (isUnauthorized(error)) renderLogin();
      showMessage(error.message, true);
    } finally {
      button.disabled = false;
    }
  };
}

async function login() {
  const credentials = Object.fromEntries(new FormData(loginForm));
  const user = await signIn(credentials);

  loginForm.reset();
  await showSignedInUser(user);
}

async function logout() {
  await signOut();
  renderLogin();
}

async function showSignedInUser(user) {
  logoutButton.onclick = runAction(logoutButton, logout);
  backButton.onclick = runAction(backButton, () => showTicketList(user));
  createButton.onclick = user.role === 'colaborador'
    ? runAction(createButton, () => showTicket(user))
    : null;

  await showTicketList(user);
}

async function showTicketList(user) {
  const tickets = await fetchTickets();

  renderTicketList(user, tickets, (link, ticketId) => {
    link.onclick = runAction(link, () => openTicket(user, ticketId));
  });
}

async function openTicket(user, ticketId) {
  const ticket = await fetchTicket(ticketId);
  showTicket(user, ticket);
}

function showTicket(user, ticket) {
  const open = ticket?.status === 'aberto';
  const editable = user.role === 'colaborador' && (!ticket || open);
  const canClose = user.role === 'administrador' && open;

  ticketForm.onsubmit = editable
    ? runAction(saveButton, () => saveTicket(user, ticket?.id))
    : (event) => event.preventDefault();

  closeButton.onclick = canClose
    ? runAction(closeButton, () => finishTicket(user, ticket.id))
    : null;

  renderTicketForm(ticketForm, { ticket, editable, canClose });
}

async function saveTicket(user, ticketId) {
  const fields = Object.fromEntries(new FormData(ticketForm));
  const ticket = ticketId === undefined
    ? await createTicket(fields)
    : await updateTicket(ticketId, fields);

  showTicket(user, ticket);
  showMessage('Chamado salvo.');
}

async function finishTicket(user, ticketId) {
  const ticket = await closeTicket(ticketId);

  showTicket(user, ticket);
  showMessage('Chamado encerrado.');
}

async function restoreSession() {
  try {
    const user = await fetchUser();
    await showSignedInUser(user);
  } catch (error) {
    renderLogin();
    if (!isUnauthorized(error)) showMessage(error.message, true);
  }
}

loginForm.onsubmit = runAction(loginForm.querySelector('button'), login);

await restoreSession();
