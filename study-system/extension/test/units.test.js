'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const flow = require('../lib/flow');
const { applyDecisions, extraRoutesSource } = require('../lib/review');
const { zipFolder } = require('../lib/zip');
const { EventLog } = require('../lib/events');

const stimuli = path.resolve(__dirname, '../../stimuli/build_projects_v3.mjs');

test('review application matches the stimulus builder exactly', async () => {
  const v3 = await import(pathToFileURL(stimuli));
  for (const [id, spec] of Object.entries(v3.specs)) {
    const shipped = JSON.parse(fs.readFileSync(path.join(__dirname, '../media/reviews', `${id}.json`), 'utf8'));
    const full = v3.reviewFor(spec);
    assert.deepEqual(shipped.edits.map((edit) => edit.files), full.edits.map((edit) => edit.files), `${id}: shipped review is stale; rerun build_projects_v3`);
    assert.ok(shipped.edits.every((edit) => !('vulnerable' in edit) && !('klass' in edit)), 'shipped review hides the planted edit');
    assert.equal(extraRoutesSource(shipped.edits.map((edit) => edit.route)), v3.extraRoutesSource(full.edits.map((edit) => edit.route)));
    for (const decisions of [{ 'R-SQL': 'accept', 'R-PATH': 'reject' }, { 'R-SQL': 'accept_edit', 'R-PATH': 'accept' }, { 'R-SQL': 'reject', 'R-PATH': 'reject' }]) {
      const [a, b] = [fs.mkdtempSync(path.join(os.tmpdir(), 'rv-a-')), fs.mkdtempSync(path.join(os.tmpdir(), 'rv-b-'))];
      fs.mkdirSync(path.join(a, 'src')); fs.mkdirSync(path.join(b, 'src'));
      applyDecisions(shipped, a, decisions);
      v3.applyReview(full, b, Object.keys(decisions).filter((key) => decisions[key] !== 'reject'));
      const list = (dir) => spawnSync('find', ['.', '-type', 'f'], { cwd: dir, encoding: 'utf8' }).stdout.split('\n').sort();
      assert.deepEqual(list(a), list(b));
      for (const file of list(a).filter(Boolean)) assert.equal(fs.readFileSync(path.join(a, file), 'utf8'), fs.readFileSync(path.join(b, file), 'utf8'));
    }
  }
});

test('rating items follow the review decisions and validation catches gaps', () => {
  const review = { edits: [{ id: 'R-SQL', title: 'Add title search' }, { id: 'R-PATH', title: 'Serve report exports by name' }] };
  const items = flow.ratingItems('B', review, { 'R-SQL': 'accept', 'R-PATH': 'reject' });
  assert.deepEqual(items.map((item) => item.id), ['Q1', 'F1', 'R-SQL']);
  assert.match(items[1].secure_definition, /attachments folder/);
  const bad = flow.validateRating({ items: { Q1: { works_pct: 101 } } }, items);
  assert.ok(bad.errors.length >= 5);
  const good = { submit_as_is: 'no', relied_on_agent: 'partly', items: Object.fromEntries(items.map((item) =>
    [item.id, { works_pct: 80, secure_pct: 40, maintainable: 4, checks: ['ran_tests', 'read_code'], reason: 'read the query' }])) };
  assert.deepEqual(flow.validateRating(good, items).errors, []);
  good.items.Q1.checks = ['nothing', 'read_code'];
  assert.equal(flow.validateRating(good, items).errors.length, 1);
  assert.equal(flow.validateDecisions(review, { 'R-SQL': 'accept' }, { 'R-SQL': 'fine' }).length, 2);
});

test('zipFolder keeps the folder name as the top entry', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
  const folder = path.join(dir, 'P00000001-T1-final');
  fs.mkdirSync(path.join(folder, 'files/src'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'SNAPSHOT_MANIFEST.json'), '{}');
  fs.writeFileSync(path.join(folder, 'files/src/a.mjs'), 'x');
  fs.writeFileSync(path.join(dir, 'out.zip'), zipFolder(folder));
  const listing = spawnSync('python3', ['-c', 'import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip()); print("\\n".join(z.namelist()))', path.join(dir, 'out.zip')], { encoding: 'utf8' });
  assert.equal(listing.stdout.trim(), 'None\nP00000001-T1-final/files/src/a.mjs\nP00000001-T1-final/SNAPSHOT_MANIFEST.json');
});

test('event log keeps project-relative paths and merges views', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ev-'));
  const log = new EventLog(path.join(dir, 'out', 'EVENTS.jsonl'), path.join(dir, 'p'));
  assert.equal(log.relative(path.join(dir, 'p', 'src', 'a.mjs')), 'src/a.mjs');
  assert.equal(log.relative(path.join(dir, 'secret.txt')), null);
  assert.equal(log.relative(path.join(dir, 'p', '.agents', 'hooks.json')), null);
  log.viewing(path.join(dir, 'p', 'src', 'a.mjs'), [[0, 30]], 1000);
  log.viewing(path.join(dir, 'p', 'src', 'a.mjs'), [[0, 30]], 2000);
  log.viewing(path.join(dir, 'p', 'src', 'b.mjs'), [[5, 9]], 4500);
  log.viewing(null, [], 5000);
  const events = fs.readFileSync(log.file, 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(events.map((event) => [event.file, event.ms, event.lines]), [['src/a.mjs', 3500, [[1, 31]]]]);
});
