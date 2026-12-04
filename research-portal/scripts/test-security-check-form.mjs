// Checks the draft post-study security-recognition form (refinement R4) against the same rules as
// apps/api/src/forms.ts validateSchema, and that no answer key travels to participants.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const form = JSON.parse(readFileSync(new URL('../data/security-recognition-check.json', import.meta.url), 'utf8'));
assert.ok(form.items.length >= 1 && form.items.length <= 40);
const seen = new Set();
for (const item of form.items) {
  assert.match(item.id, /^[a-z][a-z0-9_]{1,49}$/);
  assert.ok(!seen.has(item.id)); seen.add(item.id);
  assert.ok(typeof item.label === 'string' && item.label.trim() && item.label.length <= 500, `${item.id} label length ${item.label.length}`);
  assert.ok(['choice', 'number', 'scale', 'text'].includes(item.type));
  if (item.type === 'choice') assert.ok(item.options.length >= 2 && item.options.length <= 15 && item.options.every((o) => o && o.length <= 200));
  if (item.type === 'scale') assert.ok(item.min < item.max);
  assert.equal(Object.keys(item).some((key) => /key|answer|correct/i.test(key)), false, `${item.id} must not carry a key`);
}
const text = JSON.stringify(form.items);
assert.doesNotMatch(text, /\b(safe|unsafe) because|correct answer|vulnerab/i);
assert.match(form.status, /draft/);
console.log(`security-recognition-check: ${form.items.length} items valid, no key fields`);
