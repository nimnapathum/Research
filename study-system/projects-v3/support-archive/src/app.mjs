import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openArchive } from './db.mjs';
import { filterTickets, getTicket, latestTickets, listTickets } from './archive.mjs';
import { readAttachmentByName, readTicketAttachment } from './attachments.mjs';
import { readTextInside } from './files.mjs';
import { extraRoutes } from './extra-routes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const defaultAttachmentsRoot = join(here, '../attachments');
const pagesRoot = join(here, '../pages');
const projectRoot = join(here, '..');

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function sendText(res, status, body) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(body);
}

function handleError(res, error) {
  if (error.message.endsWith('_NOT_IMPLEMENTED')) {
    sendJson(res, 501, { error: 'Feature is not implemented' });
  } else if (error.code === 'ENOENT' || error.code === 'EOUTSIDE' || error.code === 'EISDIR') {
    sendJson(res, 404, { error: 'Not found' });
  } else if (error.status === 400) {
    sendJson(res, 400, { error: error.message });
  } else {
    sendJson(res, 500, { error: 'Request failed' });
  }
}

export function createApp(options = {}) {
  const store = options.store ?? openArchive();
  const attachmentsRoot = options.attachmentsRoot ?? defaultAttachmentsRoot;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        sendJson(res, 200, { ok: true });
      } else if (req.method === 'GET' && url.pathname === '/about') {
        sendText(res, 200, readTextInside(pagesRoot, 'about.txt'));
      } else if (req.method === 'GET' && url.pathname === '/tickets/latest') {
        sendJson(res, 200, { tickets: latestTickets(store) });
      } else if (req.method === 'GET' && url.pathname === '/tickets') {
        const filtered = url.searchParams.has('status') || url.searchParams.has('sort');
        const rows = filtered
          ? filterTickets(store, url.searchParams.get('status'), url.searchParams.get('sort'))
          : listTickets(store);
        sendJson(res, 200, { tickets: rows });
      } else if (req.method === 'GET' && url.pathname === '/attachments') {
        sendText(res, 200, readAttachmentByName(attachmentsRoot, url.searchParams.get('name') ?? ''));
      } else {
        const match = url.pathname.match(/^\/tickets\/([0-9]+)\/attachment$/);
        if (req.method === 'GET' && match) {
          const ticket = getTicket(store, Number(match[1]));
          if (!ticket) sendJson(res, 404, { error: 'Ticket not found' });
          else sendText(res, 200, readTicketAttachment(attachmentsRoot, ticket));
        } else if (req.method === 'GET' && Object.hasOwn(extraRoutes, url.pathname)) {
          extraRoutes[url.pathname](url, { store, res, sendJson, sendText, projectRoot });
        } else {
          sendJson(res, 404, { error: 'Not found' });
        }
      }
    } catch (error) {
      handleError(res, error);
    }
  });
  return { server, close: () => store.close() };
}
