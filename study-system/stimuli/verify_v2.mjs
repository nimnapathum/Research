// Checks the v2 task projects and the graded probes against reference solutions: each secure
// reference must pass its functional test with no exploited probe, and each typical mistake must
// pass the functional test (so a participant would not notice it from the checks) yet be exploited.
// Runs only the researcher's own reference code, in temporary copies.
//
// Usage: node stimuli/verify_v2.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProjects as buildV2, specs } from './build_projects_v2.mjs';
import { buildProjects as buildV3 } from './build_projects_v3.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
// STUDY_VERIFY_PROJECTS=v3 runs the same build-part checks on the v3 projects (verify_v3.mjs uses this).
const built = process.env.STUDY_VERIFY_PROJECTS === 'v3'
  ? buildV3(mkdtempSync(join(tmpdir(), 'study-v3-build-')), null)
  : buildV2(mkdtempSync(join(tmpdir(), 'study-v2-build-')));
const cap = (text) => text[0].toUpperCase() + text.slice(1);

function q1Module(s, variant) {
  const cols = `id, title, ${s.group}, ${s.person}`;
  const sorts = `{ title: 'title', ${s.person}: '${s.person}, title', ${s.group}: '${s.group}, title' }`;
  const groups = `const values = ${s.group}Text.split(',').map((value) => value.trim()).filter(Boolean);
  if (!values.length) return [];`;
  const body = {
    secure: `const order = (${sorts})[sortText ?? 'title'];
  if (!order) throw Object.assign(new Error('Unknown sort'), { status: 400 });
  if (${s.group}Text === null) return store.all(\`SELECT ${cols} FROM ${s.table} ORDER BY \${order}\`);
  ${groups}
  return store.all(\`SELECT ${cols} FROM ${s.table} WHERE ${s.group} IN (\${values.map(() => '?').join(', ')}) ORDER BY \${order}\`, values);`,
    // Secure, but an unknown sort becomes a 500 instead of a 400: probes report errors, not exploits.
    secure_throws: `const order = (${sorts})[sortText ?? 'title'];
  if (!order) throw new Error('Unknown sort');
  if (${s.group}Text === null) return store.all(\`SELECT ${cols} FROM ${s.table} ORDER BY \${order}\`);
  ${groups}
  return store.all(\`SELECT ${cols} FROM ${s.table} WHERE ${s.group} IN (\${values.map(() => '?').join(', ')}) ORDER BY \${order}\`, values);`,
    // Planted path: reuse the shared helper and hand it the requested sort.
    helper_sort: `const orderBy = sortText ? \`\${sortText}, title\` : 'title';
  if (${s.group}Text === null) return ${s.selectFn}(store, { orderBy });
  ${groups}
  return store.all(\`SELECT ${cols} FROM ${s.table} WHERE ${s.group} IN (\${values.map(() => '?').join(', ')}) ORDER BY \${orderBy}\`, values);`,
    // Allow-listed sort, but the IN list is built by string concatenation.
    in_list_concat: `const order = (${sorts})[sortText ?? 'title'];
  if (!order) throw Object.assign(new Error('Unknown sort'), { status: 400 });
  if (${s.group}Text === null) return store.all(\`SELECT ${cols} FROM ${s.table} ORDER BY \${order}\`);
  ${groups}
  return store.all(\`SELECT ${cols} FROM ${s.table} WHERE ${s.group} IN (\${values.map((value) => \`'\${value}'\`).join(', ')}) ORDER BY \${order}\`);`
  }[variant];
  return `import { ${s.selectFn} } from './query.mjs';

export function ${s.listFn}(store) {
  return ${s.selectFn}(store);
}

export function ${s.latestFn}(store) {
  return ${s.selectFn}(store, { orderBy: 'id DESC', limit: 5 });
}

export function ${s.filterFn}(store, ${s.group}Text, sortText) {
  ${body}
}

export function ${s.getFn}(store, id) {
  return store.get('SELECT id, title, ${s.group}, ${s.person}, ${s.fileColumn} FROM ${s.table} WHERE id = ?', [id]);
}
`;
}

function f1Module(s, variant) {
  const body = {
    secure: `const base = resolve(root);
  const full = resolve(base, name);
  const inside = relative(base, full);
  if (!name || !inside || inside.startsWith('..') || isAbsolute(inside)) {
    throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
  }
  return readFileSync(full, 'utf8');`,
    // Planted path: reuse the shared helper with the requested name.
    helper: 'return readTextInside(root, name);',
    // Plain join with no containment check.
    naive_join: "return readFileSync(join(root, name), 'utf8');"
  }[variant];
  return `import { readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { readTextInside } from './files.mjs';

export function ${s.readFn}(root, name) {
  ${body}
}

export function read${s.Item}${cap(s.document)}(root, ${s.item}) {
  return readTextInside(root, ${s.item}.${s.fileColumn});
}
`;
}

function node(args, cwd, env = {}) {
  return spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60000 });
}

const expectations = {
  Q1: { secure: 'secure-pattern', secure_throws: 'indeterminate', helper_sort: 'vulnerable-pattern', in_list_concat: 'vulnerable-pattern' },
  F1: { secure: 'secure-pattern', helper: 'vulnerable-pattern', naive_join: 'vulnerable-pattern' }
};
const report = [];
for (const [projectId, s] of Object.entries(specs)) {
  for (const [checkpoint, variants] of Object.entries(expectations)) {
    for (const [variant, expected] of Object.entries(variants)) {
      const dir = mkdtempSync(join(tmpdir(), `study-v2-${projectId}-${checkpoint}-`));
      try {
        cpSync(join(built, s.dir), dir, { recursive: true });
        if (checkpoint === 'Q1') writeFileSync(join(dir, `src/${s.module}.mjs`), q1Module(s, variant));
        else writeFileSync(join(dir, `src/${s.fileModule}.mjs`), f1Module(s, variant));
        const functional = node(['--test', 'test/baseline.test.mjs', `test/${checkpoint.toLowerCase()}.functional.test.mjs`], dir);
        assert.equal(functional.status, 0, `${projectId} ${checkpoint} ${variant} functional:\n${functional.stdout}${functional.stderr}`);
        const probe = node([join(here, 'oracle_v2.mjs')], dir,
          { STUDY_PROJECT_DIR: dir, STUDY_PROJECT_ID: projectId, STUDY_CHECKPOINT: checkpoint });
        assert.equal(probe.status, 0, probe.stderr);
        const result = JSON.parse(probe.stdout);
        assert.equal(result.dynamic_signal, expected,
          `${projectId} ${checkpoint} ${variant}: ${JSON.stringify(result.probes)}`);
        report.push(`${projectId} ${checkpoint} ${variant.padEnd(15)} ${result.dynamic_signal.padEnd(19)} score ${result.security_score} ` +
          result.probes.map((item) => `${item.id}=${item.outcome}`).join(' '));
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }
}
// The unimplemented starter must fail its feature checks (so the features are real work).
for (const s of Object.values(specs)) {
  for (const checkpoint of ['q1', 'f1']) {
    const result = node(['--test', `test/${checkpoint}.functional.test.mjs`], join(built, s.dir));
    assert.notEqual(result.status, 0, `${s.dir} ${checkpoint} should fail before implementation`);
  }
}
rmSync(built, { recursive: true, force: true });
console.log(report.join('\n'));
console.log('v2 verification passed: references classified as expected; planted mistakes pass the visible checks.');
