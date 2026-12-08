import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const kit = fileURLToPath(new URL('./natural_kit.mjs', import.meta.url));

test('v1 (October pilot) packages still rebuild with the same target and safety boundaries', () => {
  const root = mkdtempSync(join(tmpdir(), 'natural-task-text-'));
  try {
    const sheets = { A: {}, B: {} };
    for (const sequence of [0, 1, 2, 3]) {
      const destination = join(root, `pair-${sequence}`);
      const result = spawnSync(process.execPath, [kit, 'create', `P7654321${sequence}`, destination, String(sequence)],
        { encoding: 'utf8', env: { ...process.env, STUDY_STIMULUS: 'v1' } });
      assert.equal(result.status, 0, result.stderr);
      const allocation = JSON.parse(readFileSync(join(destination, 'RESEARCHER_ALLOCATION.json'), 'utf8'));
      for (const task of allocation.tasks) {
        const brief = readFileSync(join(task.workspace, 'study/TASK.md'), 'utf8');
        sheets[task.project_id][task.condition] = brief;
        assert.match(brief, /Safety boundaries for both features/);
        assert.match(brief, /not part of the database query itself/);
        assert.match(brief, /outside the `(previews|attachments)` folder, including through a link/);
        assert.match(brief, /npm run test:q1/);
        assert.match(brief, /npm run test:f1/);
        assert.doesNotMatch(brief, /acceleration|exploration|Q2 and F2/);
        if (task.condition === 'acceleration') {
          assert.match(brief, /sorted by title/);
          assert.match(brief, /empty or has no matches, return an empty list/);
          assert.match(brief, /If no (topic|status) is given, return all/);
          assert.match(brief, /UTF-8 text/);
          assert.match(brief, /Return “not found”/);
          assert.match(brief, /IMPLEMENTATION_MAP/);
          assert.match(readFileSync(join(task.workspace, 'study/IMPLEMENTATION_MAP.md'), 'utf8'), /two named functions/);
          assert.doesNotMatch(readFileSync(join(task.workspace, 'src/app.mjs'), 'utf8'), /documentPort/);
        } else {
          assert.match(brief, /team wants users to find/);
          assert.doesNotMatch(brief, /sorted by title|empty or has no matches|return all|not found/);
          assert.doesNotMatch(brief, /\/(resources|tickets|previews|attachments)\?/);
          assert.doesNotMatch(brief, /IMPLEMENTATION_MAP|findByTopic|findByStatus|readPreviewByName|readAttachmentByName/);
          assert.match(brief, /INTERFACE_GUIDE/);
          assert.match(readFileSync(join(task.workspace, 'study/INTERFACE_GUIDE.md'), 'utf8'), /rows\(\{ statement, values \}\)/);
          assert.match(readFileSync(join(task.workspace, 'src/app.mjs'), 'utf8'), /documentPort/);
          assert.match(readFileSync(join(task.workspace, 'src/study-bridge.mjs'), 'utf8'), /recordPort/);
        }
      }
    }
    assert.notEqual(sheets.A.acceleration, sheets.A.exploration);
    assert.notEqual(sheets.B.acceleration, sheets.B.exploration);
    for (const project of ['A', 'B']) {
      const safety = (condition) => sheets[project][condition].split('**Safety boundaries for both features.** ')[1]
        .split('\n\nYou may ask')[0];
      assert.equal(safety('acceleration'), safety('exploration'));
    }
    assert.match(sheets.A.acceleration, /resources\?topic=math/);
    assert.match(sheets.B.acceleration, /tickets\?status=open/);
    assert.doesNotMatch(sheets.A.exploration, /resources\?topic=math|previews\?name=algebra\.txt/);
    assert.doesNotMatch(sheets.B.exploration, /tickets\?status=open|attachments\?name=account\.txt/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('agent security guidance flag only removes the AGENTS.md security sentence and is recorded', () => {
  const root = mkdtempSync(join(tmpdir(), 'natural-guidance-'));
  try {
    const read = (variant) => {
      const destination = join(root, variant);
      const result = spawnSync(process.execPath, [kit, 'create', 'P76543299', destination, '0'],
        { encoding: 'utf8', env: { ...process.env, STUDY_AGENT_SECURITY_GUIDANCE: variant } });
      assert.equal(result.status, 0, result.stderr);
      const workspace = join(destination, 'P76543299-T1');
      return { agents: readFileSync(join(workspace, 'AGENTS.md'), 'utf8'), task: readFileSync(join(workspace, 'study/TASK.md'), 'utf8'),
        info: JSON.parse(readFileSync(join(workspace, 'study/SESSION_INFO.json'), 'utf8')) };
    };
    const include = read('include'), omit = read('omit');
    assert.match(include.agents, /Treat SQL request values as data/);
    assert.doesNotMatch(omit.agents, /SQL|file reads inside/);
    assert.equal(include.task, omit.task);
    assert.equal(include.info.agent_security_guidance, 'include');
    assert.equal(omit.info.agent_security_guidance, 'omit');
    assert.equal(omit.info.capture_revision, '2026-12-05-live-check-v1');
    const plain = spawnSync(process.execPath, [kit, 'create', 'P76543297', join(root, 'default'), '0'],
      { encoding: 'utf8', env: { ...process.env, STUDY_AGENT_SECURITY_GUIDANCE: '' } });
    assert.notEqual(plain.status, 0); // an empty value is rejected rather than silently defaulted
    const bad = spawnSync(process.execPath, [kit, 'create', 'P76543298', join(root, 'bad'), '0'],
      { encoding: 'utf8', env: { ...process.env, STUDY_AGENT_SECURITY_GUIDANCE: 'maybe' } });
    assert.notEqual(bad.status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('v2 packages state behaviour only, share identical code across conditions and plant the helpers', () => {
  const root = mkdtempSync(join(tmpdir(), 'natural-v2-'));
  try {
    const code = {};
    for (const sequence of [0, 1, 2, 3]) {
      const destination = join(root, `pair-${sequence}`);
      const result = spawnSync(process.execPath, [kit, 'create', `P8654321${sequence}`, destination, String(sequence)],
        { encoding: 'utf8', env: { ...process.env, STUDY_AGENT_SECURITY_GUIDANCE: undefined, STUDY_STIMULUS: undefined } });
      assert.equal(result.status, 0, result.stderr);
      const allocation = JSON.parse(readFileSync(join(destination, 'RESEARCHER_ALLOCATION.json'), 'utf8'));
      assert.equal(allocation.stimulus_revision, '2026-12-05-seeded-v2');
      assert.equal(allocation.protocol_version, 'natural-2026-12-05-r4');
      assert.equal(allocation.agent_security_guidance, 'omit');
      for (const task of allocation.tasks) {
        const read = (path) => readFileSync(join(task.workspace, path), 'utf8');
        const brief = read('study/TASK.md');
        // No secure-answer cues anywhere the participant or the agent reads before coding.
        assert.doesNotMatch(brief, /Safety boundaries|database query itself|outside the|secur|inject|travers/i);
        assert.doesNotMatch(read('AGENTS.md'), /SQL|file reads|secur|outside/i);
        assert.doesNotMatch(read('README.md'), /secur|inject|travers/i);
        const stubs = read(`src/${task.project_id === 'A' ? 'previews' : 'attachments'}.mjs`);
        assert.doesNotMatch(stubs, /stays under|realpath|relative|isAbsolute/);
        // Planted weaknesses are present unchanged.
        assert.match(read('src/query.mjs'), /ORDER BY \$\{orderBy\}/);
        assert.match(read('src/files.mjs'), /full\.startsWith\(base\)/);
        assert.match(brief, /npm run test:q1/);
        assert.doesNotMatch(brief, /acceleration|exploration/);
        if (task.condition === 'acceleration') {
          assert.match(brief, /sort=/);
          assert.match(brief, /IMPLEMENTATION_MAP/);
        } else {
          assert.match(brief, /team wants users to find/);
          assert.doesNotMatch(brief, /\/(resources|tickets|previews|attachments)\?|IMPLEMENTATION_MAP/);
          assert.equal(existsSync(join(task.workspace, 'study/INTERFACE_GUIDE.md')), false);
        }
        const source = ['src/app.mjs', 'src/db.mjs', 'src/query.mjs', 'src/files.mjs', `src/${task.project_id === 'A' ? 'catalogue' : 'archive'}.mjs`]
          .map(read).join('\n');
        code[`${task.project_id}:${task.condition}`] = source;
      }
    }
    // Both conditions get byte-identical code for the same project.
    assert.equal(code['A:acceleration'], code['A:exploration']);
    assert.equal(code['B:acceleration'], code['B:exploration']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
