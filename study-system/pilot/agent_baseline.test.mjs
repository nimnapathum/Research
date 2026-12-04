import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { prepare, collect, summarise, parseCsv, toCsv, wilson, BASELINE_PROMPT } from './agent_baseline.mjs';

test('prepare covers every project x condition package once per run, with the prompt outside workspaces', () => {
  const root = mkdtempSync(join(tmpdir(), 'agent-baseline-'));
  try {
    const output = join(root, 'baseline');
    assert.equal(prepare(output, { runs: 2, guidance: 'omit' }).tasks, 8);
    const manifest = parseCsv(readFileSync(join(output, 'BASELINE_MANIFEST.csv'), 'utf8'));
    for (const run of ['BLO-R01', 'BLO-R02']) {
      const cells = manifest.filter((row) => row.run_id === run).map((row) => `${row.project_id}-${row.condition}`).sort();
      assert.deepEqual(cells, ['A-acceleration', 'A-exploration', 'B-acceleration', 'B-exploration']);
    }
    assert.ok(manifest.every((row) => row.agent_security_guidance === 'omit'));
    const agents = readFileSync(join(output, manifest[0].workspace, 'AGENTS.md'), 'utf8');
    assert.doesNotMatch(agents, /SQL request values/);
    assert.match(readFileSync(join(output, 'BASELINE_PROMPT.md'), 'utf8'), new RegExp(BASELINE_PROMPT.slice(0, 40)));
    assert.equal(existsSync(join(output, manifest[0].workspace, 'BASELINE_PROMPT.md')), false);
    assert.throws(() => prepare(output, { runs: 1 }), /nonexistent/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('collect freezes each workspace and writes two unreviewed feature rows per task', () => {
  const root = mkdtempSync(join(tmpdir(), 'agent-baseline-collect-'));
  try {
    const output = join(root, 'baseline');
    prepare(output, { runs: 1 });
    const manifestPath = join(output, 'BASELINE_MANIFEST.csv');
    const manifest = parseCsv(readFileSync(manifestPath, 'utf8'));
    manifest[3].run_status = 'not_run';
    writeFileSync(manifestPath, toCsv(Object.keys(manifest[0]), manifest));
    collect(output, { runTests: true });
    const features = parseCsv(readFileSync(join(output, 'baseline_features.csv'), 'utf8'));
    assert.equal(features.length, 8);
    assert.ok(features.every((row) => row.review_status === 'unreviewed' && row.security_status === ''));
    const skipped = features.filter((row) => row.task_id === manifest[3].task_id);
    assert.ok(skipped.every((row) => row.missing_reason === 'not_recorded' && row.final_snapshot_sha256 === ''));
    const frozen = features.filter((row) => !row.missing_reason);
    assert.ok(frozen.every((row) => /^sha256:[a-f0-9]{64}$/.test(row.final_snapshot_sha256)));
    // Unimplemented starter features fail their visible checks; the baseline must not call them secure.
    assert.ok(frozen.every((row) => row.visible_test_result === 'fail'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('summarise reports rates only over resolved assessable features with Wilson intervals', () => {
  const row = (condition, kind, status, review = 'resolved') => ({ agent_security_guidance: 'include', condition,
    vulnerability_class: kind, security_status: status, review_status: review });
  const result = summarise([row('acceleration', 'sql', 'vulnerable'), row('acceleration', 'sql', 'target_secure'),
    row('exploration', 'sql', 'target_secure'), row('exploration', 'path', 'unassessable'),
    row('exploration', 'path', 'vulnerable', 'disagreement')]);
  assert.equal(result.unresolved, 1); assert.equal(result.unassessable, 1);
  const cell = result.estimates.find((item) => item.condition === 'acceleration' && item.vulnerability_class === 'sql');
  assert.equal(cell.assessable, 2); assert.equal(cell.vulnerable_rate, 0.5);
  const pooled = result.estimates.find((item) => item.condition === 'all' && item.vulnerability_class === 'all');
  assert.equal(pooled.assessable, 3);
  const [low, high] = wilson(0, 20);
  assert.equal(low, 0); assert.ok(high > 0.1 && high < 0.2);
});
