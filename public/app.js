const element = (id) => document.getElementById(id);
const loginForm = element('login');
const ticketForm = element('ticket');
const views = ['login-view', 'list-view', 'ticket-view'];
let user;
let currentTicket;
let csrfToken;

function showMessage(text = '', error = false) {
  const message = element('message');
  message.textContent = text;
  message.hidden = !text;
  message.toggleAttribute('data-error', error);
}

function showView(id) {
  for (const view of views) element(view).hidden = view !== id;
  element('account').hidden = !user;
  element('identity').textContent = user ? `${user.login} · ${user.role}` : '';
}

async function request(path, method = 'GET', body) {
  const headers = {};
  if (body) {
    headers['Content-Type'] = 'application/json';
  }
  if (csrfToken && ['POST', 'PATCH'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const receivedToken = response.headers.get('X-CSRF-Token');
  if (receivedToken) csrfToken = receivedToken;
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      user = undefined;
      csrfToken = undefined;
      showView('login-view');
    }
    throw new Error(result.error);
  }
  return result;
}

function run(button, action) {
  return async (event) => {
    event.preventDefault();
    button.disabled = true;
    showMessage();
    try {
      await action();
    } catch (error) {
      showMessage(error.message, true);
    } finally {
      button.disabled = false;
    }
  };
}

async function showList() {
  const tickets = await request('/tickets');
  const list = element('tickets');
  list.replaceChildren();
  for (const ticket of tickets) {
    const row = document.createElement('li');
    const link = document.createElement('button');
    link.textContent = `#${ticket.id} ${ticket.title}`;
    link.addEventListener('click', run(link, async () => {
      showTicket(await request(`/tickets/${ticket.id}`));
    }));
    const status = document.createElement('span');
    status.className = 'status';
    status.textContent = ticket.status;
    row.append(link, status);
    list.append(row);
  }
  const collaborator = user.role === 'colaborador';
  element('list-heading').textContent = collaborator ? 'Meus chamados' : 'Fila de chamados';
  element('create').hidden = !collaborator;
  element('empty').hidden = tickets.length > 0;
  showView('list-view');
}

function showTicket(ticket) {
  currentTicket = ticket;
  const editable = user.role === 'colaborador' && (!ticket || ticket.status === 'aberto');
  element('ticket-heading').textContent = ticket ? `Chamado #${ticket.id}` : 'Novo chamado';
  element('ticket-status').textContent = ticket ? `Status: ${ticket.status}` : '';
  element('ticket-status').hidden = !ticket;
  for (const field of ['title', 'description']) {
    const input = ticketForm.elements.namedItem(field);
    input.value = ticket?.[field] ?? '';
    input.readOnly = !editable;
  }
  element('save').hidden = !editable;
  element('close').hidden = user.role !== 'administrador' || ticket?.status !== 'aberto';
  showView('ticket-view');
  if (editable) ticketForm.elements.namedItem('title').focus();
}

loginForm.addEventListener('submit', run(loginForm.querySelector('button'), async () => {
  user = await request('/login', 'POST', Object.fromEntries(new FormData(loginForm)));
  loginForm.reset();
  await showList();
}));
element('logout').addEventListener('click', run(element('logout'), async () => {
  await request('/logout', 'POST');
  user = undefined;
  csrfToken = undefined;
  showView('login-view');
}));
element('create').addEventListener('click', run(element('create'), () => showTicket()));
element('back').addEventListener('click', run(element('back'), showList));
ticketForm.addEventListener('submit', run(element('save'), async () => {
  if (element('save').hidden) return;
  const fields = Object.fromEntries(new FormData(ticketForm));
  const ticket = currentTicket
    ? await request(`/tickets/${currentTicket.id}`, 'PATCH', fields)
    : await request('/tickets', 'POST', fields);
  showTicket(ticket);
  showMessage('Chamado salvo.');
}));
element('close').addEventListener('click', run(element('close'), async () => {
  showTicket(await request(`/tickets/${currentTicket.id}/close`, 'POST'));
  showMessage('Chamado encerrado.');
}));

try {
  user = await request('/me');
  await showList();
} catch (error) {
  if (!user) showView('login-view');
  if (error.message !== 'Entre para continuar.') showMessage(error.message, true);
}
