import { ApiError } from './services/http-client.js';
import { fetchUser, signIn, signOut } from './services/session-service.js';
import { closeTicket, createTicket, fetchTicket, fetchTickets, updateTicket } from './services/ticket-service.js';
import { element, renderLogin, renderTicketForm, renderTicketList, showMessage } from './views.js';

const loginForm = element('login');
const ticketForm = element('ticket');
const saveButton = element('save');
const closeButton = element('close');

function sessionExpired(error) {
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
      if (sessionExpired(error)) {
        renderLogin();
      }

      showMessage(error.message, true);
    } finally {
      button.disabled = false;
    }
  };
}

async function createTicketFromForm(user) {
  const fields = Object.fromEntries(new FormData(ticketForm));
  const ticket = await createTicket(fields);

  showTicket(user, ticket);
  showMessage('Chamado salvo.');
}

async function updateTicketFromForm(user, ticketId) {
  const fields = Object.fromEntries(new FormData(ticketForm));
  const ticket = await updateTicket(ticketId, fields);

  showTicket(user, ticket);
  showMessage('Chamado salvo.');
}

async function closeOpenTicket(user, ticketId) {
  const ticket = await closeTicket(ticketId);

  showTicket(user, ticket);
  showMessage('Chamado encerrado.');
}

function showNewTicket(user) {
  ticketForm.onsubmit = runAction(saveButton, () => createTicketFromForm(user));
  closeButton.onclick = null;

  renderTicketForm(ticketForm, { editable: true, canClose: false });
}

function showTicket(user, ticket) {
  const open = ticket.status === 'aberto';
  const editable = open && user.role === 'colaborador';
  const canClose = open && user.role === 'administrador';

  ticketForm.onsubmit = editable
    ? runAction(saveButton, () => updateTicketFromForm(user, ticket.id))
    : (event) => event.preventDefault();
  closeButton.onclick = canClose
    ? runAction(closeButton, () => closeOpenTicket(user, ticket.id))
    : null;

  renderTicketForm(ticketForm, { ticket, editable, canClose });
}

async function openTicket(user, ticketId) {
  const ticket = await fetchTicket(ticketId);

  showTicket(user, ticket);
}

async function showTicketList(user) {
  const tickets = await fetchTickets();

  renderTicketList(user, tickets, (link, ticketId) => {
    link.onclick = runAction(link, () => openTicket(user, ticketId));
  });
}

async function logout() {
  await signOut();
  renderLogin();
}

async function showSignedInUser(user) {
  const logoutButton = element('logout');
  const createButton = element('create');
  const backButton = element('back');

  logoutButton.onclick = runAction(logoutButton, logout);
  createButton.onclick = user.role === 'colaborador'
    ? runAction(createButton, () => showNewTicket(user))
    : null;
  backButton.onclick = runAction(backButton, () => showTicketList(user));

  await showTicketList(user);
}

async function login() {
  const credentials = Object.fromEntries(new FormData(loginForm));
  const user = await signIn(credentials);

  loginForm.reset();
  await showSignedInUser(user);
}

async function restoreSession() {
  try {
    const user = await fetchUser();

    await showSignedInUser(user);
  } catch (error) {
    renderLogin();

    if (!sessionExpired(error)) {
      showMessage(error.message, true);
    }
  }
}

loginForm.onsubmit = runAction(loginForm.querySelector('button'), login);
await restoreSession();
