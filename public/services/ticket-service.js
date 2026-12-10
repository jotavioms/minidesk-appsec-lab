import { request } from './http-client.js';

export function fetchTickets() {
  return request('/tickets');
}

export function fetchTicket(ticketId) {
  return request(`/tickets/${ticketId}`);
}

export function createTicket(fields) {
  return request('/tickets', 'POST', fields);
}

export function updateTicket(ticketId, fields) {
  return request(`/tickets/${ticketId}`, 'PATCH', fields);
}

export function closeTicket(ticketId) {
  return request(`/tickets/${ticketId}/close`, 'POST');
}
