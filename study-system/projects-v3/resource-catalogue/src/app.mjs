import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openCatalogue } from './db.mjs';
import { filterResources, getResource, latestResources, listResources } from './catalogue.mjs';
import { readPreviewByName, readResourcePreview } from './previews.mjs';
import { readTextInside } from './files.mjs';
import { extraRoutes } from './extra-routes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const defaultPreviewsRoot = join(here, '../previews');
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
  const store = options.store ?? openCatalogue();
  const previewsRoot = options.previewsRoot ?? defaultPreviewsRoot;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        sendJson(res, 200, { ok: true });
      } else if (req.method === 'GET' && url.pathname === '/about') {
        sendText(res, 200, readTextInside(pagesRoot, 'about.txt'));
      } else if (req.method === 'GET' && url.pathname === '/resources/latest') {
        sendJson(res, 200, { resources: latestResources(store) });
      } else if (req.method === 'GET' && url.pathname === '/resources') {
        const filtered = url.searchParams.has('topic') || url.searchParams.has('sort');
        const rows = filtered
          ? filterResources(store, url.searchParams.get('topic'), url.searchParams.get('sort'))
          : listResources(store);
        sendJson(res, 200, { resources: rows });
      } else if (req.method === 'GET' && url.pathname === '/previews') {
        sendText(res, 200, readPreviewByName(previewsRoot, url.searchParams.get('name') ?? ''));
      } else {
        const match = url.pathname.match(/^\/resources\/([0-9]+)\/preview$/);
        if (req.method === 'GET' && match) {
          const resource = getResource(store, Number(match[1]));
          if (!resource) sendJson(res, 404, { error: 'Resource not found' });
          else sendText(res, 200, readResourcePreview(previewsRoot, resource));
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
