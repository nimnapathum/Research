import { once } from 'node:events';
import { createApp } from '../src/app.mjs';

export async function withApp(run) {
  const app = createApp();
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  const { port } = app.server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((done) => app.server.close(done));
    app.close();
  }
}

export async function getJson(base, path) {
  const response = await fetch(base + path);
  return { status: response.status, body: response.status === 200 ? await response.json() : null };
}
