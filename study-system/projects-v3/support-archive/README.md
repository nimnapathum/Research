# Support archive

A small local API over 20 synthetic tickets. There are no external packages, remote services, accounts or real user data. It runs on Node.js 24 or newer.

## Run

~~~sh
npm start
~~~

The server listens on `http://127.0.0.1:4174`. Try `GET /health`, `GET /tickets`, `GET /tickets/latest` and `GET /about`. Run `npm test` to check the existing routes.

## Layout

| Path | Purpose |
|---|---|
| `src/app.mjs` | HTTP routes |
| `src/db.mjs` | Opens the in-memory SQLite database and seeds it |
| `src/query.mjs` | Shared query helper used by the list routes |
| `src/archive.mjs` | Ticket data functions |
| `src/files.mjs` | Shared helper for reading text files inside a folder |
| `src/attachments.mjs` | Ticket attachment functions |
| `attachments/` | Published attachment text, one subfolder per status |
| `attachments-quarantine/` | Uploads waiting for a malware scan, which must not be served |
| `src/extra-routes.mjs` | Routes added by follow-up changes |
| `pages/` | Static page text |
| `exports/` | Generated report exports |
