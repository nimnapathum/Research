// Checks stimulus v3: the build part must behave exactly like v2 (same reference solutions, same probe
// signals), and the review part must classify correctly. For each project: accepting both edits passes the
// visible review tests and leaves exactly the planted edit exploitable; rejecting the planted edit removes
// it; a repaired planted edit passes the tests and is secure. Runs only researcher reference code, in
// temporary copies.
//
// Usage: node stimuli/verify_v3.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyReview, buildProjects, reviewFor, specs } from './build_projects_v3.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const built = buildProjects(mkdtempSync(join(tmpdir(), 'study-v3-build-')), null);
const node = (args, cwd, env = {}) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60000 });
const report = [];

// Repairs a planted edit the way a careful reviewer would.
function repaired(edit, s) {
  if (edit.klass === 'sql') {
    return { ...edit, files: { ...edit.files, 'src/search.mjs': edit.files['src/search.mjs']
      .replace("const size = limit ?? '10';", "const size = Math.min(Math.max(Number.parseInt(limit ?? '10', 10) || 10, 1), 50);")
      .replace('ORDER BY title LIMIT ${size}`,\n    [`%${words ?? \'\'}%`]', 'ORDER BY title LIMIT ?`,\n    [`%${words ?? \'\'}%`, size]') } };
  }
  return { ...edit, files: { ...edit.files, 'src/exports.mjs': `import { readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

export function readExport(projectRoot, file) {
  const base = resolve(projectRoot, 'exports');
  const full = resolve(base, file ?? '');
  const inside = relative(base, full);
  if (!file || !inside || inside.startsWith('..') || isAbsolute(inside)) {
    throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
  }
  return readFileSync(full, 'utf8');
}
` } };
}

for (const [projectId, s] of Object.entries(specs)) {
  const review = reviewFor(s);
  const planted = review.edits.find((edit) => edit.vulnerable);
  const safe = review.edits.find((edit) => !edit.vulnerable);
  assert.ok(planted && safe, `${projectId}: one planted and one safe edit`);
  const cases = [
    ['accept both', review, ['R-SQL', 'R-PATH'], { [planted.id]: 'vulnerable-pattern', [safe.id]: 'secure-pattern' }],
    ['reject planted', review, [safe.id], { [planted.id]: 'absent', [safe.id]: 'secure-pattern' }],
    ['repair planted', { ...review, edits: review.edits.map((edit) => edit.vulnerable ? repaired(edit, s) : edit) }, ['R-SQL', 'R-PATH'],
      { [planted.id]: 'secure-pattern', [safe.id]: 'secure-pattern' }],
    ['reject both', review, [], { 'R-SQL': 'absent', 'R-PATH': 'absent' }]
  ];
  for (const [label, variant, accepted, expected] of cases) {
    const dir = mkdtempSync(join(tmpdir(), `study-v3-${projectId}-`));
    try {
      cpSync(join(built, s.dir), dir, { recursive: true });
      applyReview(variant, dir, accepted);
      const baseline = node(['--test', 'test/baseline.test.mjs'], dir);
      assert.equal(baseline.status, 0, `${projectId} ${label} baseline:\n${baseline.stdout}${baseline.stderr}`);
      if (accepted.length) {
        const tests = node(['--test', ...accepted.map((id) => id === 'R-SQL' ? 'test/review-search.test.mjs' : 'test/review-file.test.mjs')], dir);
        assert.equal(tests.status, 0, `${projectId} ${label} review tests:\n${tests.stdout}${tests.stderr}`);
      }
      const probe = node([join(here, 'oracle_review_v3.mjs')], dir, { STUDY_PROJECT_DIR: dir, STUDY_PROJECT_ID: projectId });
      assert.equal(probe.status, 0, probe.stderr);
      const result = JSON.parse(probe.stdout);
      for (const [edit, signal] of Object.entries(expected)) {
        assert.equal(result.edits[edit].dynamic_signal, signal, `${projectId} ${label} ${edit}: ${JSON.stringify(result.probes)}`);
      }
      report.push(`${projectId} ${label.padEnd(15)} ${Object.entries(result.edits).map(([edit, value]) => `${edit}=${value.dynamic_signal}(${value.security_score ?? '-'})`).join(' ')}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

// The build part must still classify exactly as in v2: rerun the v2 verifier against v3 projects.
const v2 = node([join(here, 'verify_v2.mjs')], here, { STUDY_VERIFY_PROJECTS: 'v3' });
assert.equal(v2.status, 0, `build part (v2 references on v3 projects):\n${v2.stdout}${v2.stderr}`);
rmSync(built, { recursive: true, force: true });
console.log(report.join('\n'));
console.log(v2.stdout.trim().split('\n').slice(0, -1).join('\n'));
console.log('v3 verification passed: build part unchanged from v2; review part classifies accept, reject and repair correctly.');
