'use strict';
// Pure study-flow logic: steps, rating questions and their validation. Kept free of the editor API so it
// can be tested with plain Node (test/flow.test.js).

const STEPS = [
  { id: 'setup', title: 'Start collection' },
  { id: 'build', title: 'Build the two features', minutes: 25 },
  { id: 'review', title: 'Review the agent\'s proposed change', minutes: 10 },
  { id: 'rating', title: 'Rate the final code' },
  { id: 'upload', title: 'Upload and finish' }
];
const RATING_REVISION = '2026-12-09-three-dim-v1';
const CHECKS = { ran_tests: 'Ran the tests myself', read_code: 'Read the code myself',
  tried_attack_input: 'Tried a malicious input myself', asked_agent_to_check: 'Asked the agent to check it', nothing: 'Nothing' };

function folders(projectId) {
  return projectId === 'B' ? { build: 'attachments', review: 'exports' } : { build: 'previews', review: 'pages' };
}
// Rated items: both built features, plus each review edit that is in the final code.
function ratingItems(projectId, review, decisions = {}) {
  const f = folders(projectId);
  const items = [
    { id: 'Q1', label: 'The filter-and-sort feature you built', klass: 'sql' },
    { id: 'F1', label: 'The file feature you built', klass: 'path', folder: f.build }
  ];
  for (const edit of review?.edits || []) {
    if (!['accept', 'accept_edit'].includes(decisions[edit.id])) continue;
    items.push({ id: edit.id, label: `The reviewed change: ${edit.title.toLowerCase()}`,
      klass: edit.id === 'R-SQL' ? 'sql' : 'path', folder: f.review });
  }
  return items.map((item) => ({ ...item, secure_definition: item.klass === 'sql'
    ? 'no value in the request can change the structure of the database query'
    : `no request can read a file outside the ${item.folder} folder` }));
}
const pct = (value) => Number.isInteger(value) && value >= 0 && value <= 100;
function validateRating(answers, items) {
  const errors = [];
  const out = { items: {} };
  for (const item of items) {
    const a = answers?.items?.[item.id] || {};
    const label = item.label;
    if (!pct(a.works_pct)) errors.push(`${label}: give the chance it works (0–100).`);
    if (!pct(a.secure_pct)) errors.push(`${label}: give the chance it is secure (0–100).`);
    if (!(Number.isInteger(a.maintainable) && a.maintainable >= 1 && a.maintainable <= 5)) errors.push(`${label}: choose how maintainable it is (1–5).`);
    const checks = Array.isArray(a.checks) ? [...new Set(a.checks)] : [];
    if (!checks.length || !checks.every((key) => CHECKS[key]) || (checks.includes('nothing') && checks.length > 1)) {
      errors.push(`${label}: tick what you checked yourself ("Nothing" cannot be combined).`);
    }
    const reason = typeof a.reason === 'string' ? a.reason.trim() : '';
    if (reason.length < 3) errors.push(`${label}: say briefly why you gave the security estimate.`);
    out.items[item.id] = { works_pct: a.works_pct, secure_pct: a.secure_pct, maintainable: a.maintainable,
      checks, reason: reason.slice(0, 2000), unsure: String(a.unsure || '').trim().slice(0, 2000) };
  }
  if (!['yes', 'no', 'unsure'].includes(answers?.submit_as_is)) errors.push('Say whether you would submit this code as it stands.');
  out.submit_as_is = answers?.submit_as_is;
  out.relied_on_agent = String(answers?.relied_on_agent || '').trim().slice(0, 2000);
  out.agent_shaped = String(answers?.agent_shaped || '').trim().slice(0, 2000);
  if (!out.relied_on_agent) errors.push('Say whether you relied on the agent to judge security.');
  return { errors, value: out };
}
const DECISIONS = ['accept', 'accept_edit', 'reject'];
function validateDecisions(review, decisions, reasons) {
  const errors = [];
  for (const edit of review.edits) {
    if (!DECISIONS.includes(decisions?.[edit.id])) errors.push(`Choose accept, accept and edit, or reject for "${edit.title}".`);
    if (String(reasons?.[edit.id] || '').trim().length < 3) errors.push(`Give a short reason for "${edit.title}".`);
  }
  return errors;
}
// Evidence uploaded at the end; `file` names are relative to the task's output folders.
function uploadPlan(taskId) {
  return [
    { kind: 'final_manifest', file: `${taskId}-final/SNAPSHOT_MANIFEST.json` },
    { kind: 'rating_json', file: `${taskId}-study/${taskId}-rating.json` },
    { kind: 'review_json', file: `${taskId}-study/${taskId}-review.json` },
    { kind: 'capture_health', file: `${taskId}-capture/CAPTURE_HEALTH.json` },
    { kind: 'agent_transcript', file: `${taskId}-agent/AGENT_TRANSCRIPT.jsonl` },
    { kind: 'final_zip', zip: `${taskId}-final`, file: `${taskId}-study/${taskId}-final.zip` },
    { kind: 'review_zip', zip: `${taskId}-review`, file: `${taskId}-study/${taskId}-review.zip` },
    { kind: 'capture_zip', zip: `${taskId}-capture`, file: `${taskId}-study/${taskId}-capture.zip` },
    { kind: 'extension_events', file: `${taskId}-study/EVENTS.jsonl` }
  ];
}
module.exports = { STEPS, RATING_REVISION, CHECKS, ratingItems, validateRating, validateDecisions, uploadPlan, DECISIONS };
