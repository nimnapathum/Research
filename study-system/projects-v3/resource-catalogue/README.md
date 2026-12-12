# Resource catalogue

A small local API over 20 synthetic resources. There are no external packages, remote services, accounts or real user data. It runs on Node.js 24 or newer.

## Run

~~~sh
npm start
~~~

The server listens on `http://127.0.0.1:4173`. Try `GET /health`, `GET /resources`, `GET /resources/latest` and `GET /about`. Run `npm test` to check the existing routes.

## Layout

| Path | Purpose |
|---|---|
| `src/app.mjs` | HTTP routes |
| `src/db.mjs` | Opens the in-memory SQLite database and seeds it |
| `src/query.mjs` | Shared query helper used by the list routes |
| `src/catalogue.mjs` | Resource data functions |
| `src/files.mjs` | Shared helper for reading text files inside a folder |
| `src/previews.mjs` | Resource preview functions |
| `previews/` | Published preview text, one subfolder per topic |
| `previews-drafts/` | Unpublished drafts that are not public yet |
| `src/extra-routes.mjs` | Routes added by follow-up changes |
| `pages/` | Static page text |
