import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const kit = fileURLToPath(new URL('./natural_kit.mjs', import.meta.url));

test('task packages vary brief detail but keep the same target and safety boundaries', () => {
  const root = mkdtempSync(join(tmpdir(), 'natural-task-text-'));
  try {
    const sheets = { A: {}, B: {} };
    for (const sequence of [0, 1, 2, 3]) {
      const destination = join(root, `pair-${sequence}`);
      const result = spawnSync(process.execPath, [kit, 'create', `P7654321${sequence}`, destination, String(sequence)],
        { encoding: 'utf8' });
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
    assert.equal(omit.info.capture_revision, '2026-11-14-windows-v1');
    const bad = spawnSync(process.execPath, [kit, 'create', 'P76543298', join(root, 'bad'), '0'],
      { encoding: 'utf8', env: { ...process.env, STUDY_AGENT_SECURITY_GUIDANCE: 'maybe' } });
    assert.notEqual(bad.status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
