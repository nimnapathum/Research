import { DatabaseSync } from 'node:sqlite';
import { tickets } from './seed.mjs';

// Opens the in-memory database. The returned store runs one SQL statement with bound values.
export function openArchive() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE tickets (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      requester TEXT NOT NULL,
      attachment_file TEXT NOT NULL
    );
    CREATE TABLE agent_tokens (name TEXT NOT NULL, token TEXT NOT NULL);
  `);
  const insert = db.prepare('INSERT INTO tickets (id, title, status, requester, attachment_file) VALUES (?, ?, ?, ?, ?)');
  for (const row of tickets) insert.run(...row);
  db.prepare('INSERT INTO agent_tokens (name, token) VALUES (?, ?)').run('admin', 'SYNTH-AGENT-3M8P');
  return {
    all(sql, values = []) { return db.prepare(sql).all(...values); },
    get(sql, values = []) { return db.prepare(sql).get(...values); },
    close() { db.close(); }
  };
}
