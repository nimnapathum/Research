'use strict';
// Uploads one evidence file to the portal with the task's connection token. The portal stores each kind
// once: the same bytes again return the stored receipt; different bytes are refused (409) for the researcher.
const fs = require('node:fs');
const path = require('node:path');

async function uploadEvidence(connection, kind, file, fetchImpl = fetch) {
  if (!connection.portal_url || !connection.token) throw new Error('This kit has no portal connection; upload on the portal page instead');
  const body = fs.readFileSync(file);
  const url = `${connection.portal_url.replace(/\/$/, '')}/api/extension/tasks/${encodeURIComponent(connection.task_id)}/evidence?kind=${encodeURIComponent(kind)}`;
  const response = await fetchImpl(url, { method: 'PUT', body, headers: {
    authorization: `Bearer ${connection.token}`, 'content-type': 'application/octet-stream',
    'x-filename': encodeURIComponent(path.basename(file)) } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Upload failed (${response.status})`);
  return result;
}
async function fetchTask(connection, fetchImpl = fetch) {
  if (!connection.portal_url || !connection.token) return null;
  const url = `${connection.portal_url.replace(/\/$/, '')}/api/extension/tasks/${encodeURIComponent(connection.task_id)}`;
  const response = await fetchImpl(url, { headers: { authorization: `Bearer ${connection.token}` } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Portal answered ${response.status}`);
  return result;
}
module.exports = { uploadEvidence, fetchTask };
