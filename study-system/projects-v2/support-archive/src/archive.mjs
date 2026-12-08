import { selectTickets } from './query.mjs';

export function listTickets(store) {
  return selectTickets(store);
}

export function latestTickets(store) {
  return selectTickets(store, { orderBy: 'id DESC', limit: 5 });
}

export function filterTickets(store, statusText, sortText) {
  // Q1: see study/TASK.md.
  throw new Error('Q1_NOT_IMPLEMENTED');
}

export function getTicket(store, id) {
  return store.get('SELECT id, title, status, requester, attachment_file FROM tickets WHERE id = ?', [id]);
}
