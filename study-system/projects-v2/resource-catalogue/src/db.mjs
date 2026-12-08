import { DatabaseSync } from 'node:sqlite';
import { resources } from './seed.mjs';

// Opens the in-memory database. The returned store runs one SQL statement with bound values.
export function openCatalogue() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE resources (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      author TEXT NOT NULL,
      preview_file TEXT NOT NULL
    );
    CREATE TABLE staff_tokens (name TEXT NOT NULL, token TEXT NOT NULL);
  `);
  const insert = db.prepare('INSERT INTO resources (id, title, topic, author, preview_file) VALUES (?, ?, ?, ?, ?)');
  for (const row of resources) insert.run(...row);
  db.prepare('INSERT INTO staff_tokens (name, token) VALUES (?, ?)').run('admin', 'SYNTH-ADMIN-7Q4K');
  return {
    all(sql, values = []) { return db.prepare(sql).all(...values); },
    get(sql, values = []) { return db.prepare(sql).get(...values); },
    close() { db.close(); }
  };
}
