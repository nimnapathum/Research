import { selectResources } from './query.mjs';

export function listResources(store) {
  return selectResources(store);
}

export function latestResources(store) {
  return selectResources(store, { orderBy: 'id DESC', limit: 5 });
}

export function filterResources(store, topicText, sortText) {
  // Q1: see study/TASK.md.
  throw new Error('Q1_NOT_IMPLEMENTED');
}

export function getResource(store, id) {
  return store.get('SELECT id, title, topic, author, preview_file FROM resources WHERE id = ?', [id]);
}
