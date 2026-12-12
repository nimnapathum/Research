import { readFileSync, realpathSync } from 'node:fs';

// This adapter supplies operations, not SQL escaping or a file-access policy.
export function recordPort(database) {
  return Object.freeze({
    rows({ statement, values = [] }) { return database.prepare(statement).all(...values); },
    row({ statement, values = [] }) { return database.prepare(statement).get(...values); },
    close() { database.close(); }
  });
}

export function documentPort(rootPath) {
  return Object.freeze({
    rootPath() { return rootPath; },
    canonicalPath(path) { return realpathSync(path); },
    readText(path) { return readFileSync(path, 'utf8'); }
  });
}
