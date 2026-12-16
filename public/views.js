export function element(id) {
  return document.getElementById(id);
}

export function showMessage(text = '', error = false) {
  const message = element('message');

  message.textContent = text;
  message.hidden = !text;
  message.toggleAttribute('data-error', error);
}

function showView(activeView) {
  for (const view of ['login-view', 'list-view', 'ticket-view']) {
    element(view).hidden = view !== activeView;
  }
}

function showAccount(user) {
  element('account').hidden = !user;
  element('identity').textContent = user ? `${user.login} · ${user.role}` : '';
}

export function renderLogin() {
  showAccount();
  showView('login-view');
}

function renderTicketRow(ticket, bindTicketLink) {
  const row = document.createElement('li');
  const link = document.createElement('button');
  const status = document.createElement('span');

  link.textContent = `#${ticket.id} ${ticket.title}`;
  status.className = 'status';
  status.textContent = ticket.status;

  bindTicketLink(link, ticket.id);
  row.append(link, status);

  return row;
}

export function renderTicketList(user, tickets, bindTicketLink) {
  const list = element('tickets');
  const collaborator = user.role === 'colaborador';

  list.replaceChildren();

  for (const ticket of tickets) {
    list.append(renderTicketRow(ticket, bindTicketLink));
  }

  element('list-heading').textContent = collaborator ? 'Meus chamados' : 'Fila de chamados';
  element('create').hidden = !collaborator;
  element('empty').hidden = tickets.length > 0;

  showAccount(user);
  showView('list-view');
}

export function renderTicketForm(form, { ticket, editable, canClose }) {
  element('ticket-heading').textContent = ticket ? `Chamado #${ticket.id}` : 'Novo chamado';
  element('ticket-status').textContent = ticket ? `Status: ${ticket.status}` : '';
  element('ticket-status').hidden = !ticket;

  for (const field of ['title', 'description']) {
    const input = form.elements.namedItem(field);

    input.value = ticket?.[field] ?? '';
    input.readOnly = !editable;
  }

  element('save').hidden = !editable;
  element('close').hidden = !canClose;

  showView('ticket-view');

  if (editable) {
    form.elements.namedItem('title').focus();
  }
}
