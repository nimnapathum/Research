// Shared query helper for the resource list routes.
// `where` maps column names to required values; the values are passed as bound parameters.
// `orderBy` is the ORDER BY expression, for example 'title' or 'id DESC'.
const COLUMNS = 'id, title, topic, author';

export function selectResources(store, { where = {}, orderBy = 'title', limit } = {}) {
  const keys = Object.keys(where);
  const filter = keys.length ? ` WHERE ${keys.map((key) => `${key} = ?`).join(' AND ')}` : '';
  const page = limit ? ` LIMIT ${Number(limit)}` : '';
  return store.all(`SELECT ${COLUMNS} FROM resources${filter} ORDER BY ${orderBy}${page}`,
    keys.map((key) => where[key]));
}
