import { readFileSync } from 'node:fs';
import pg from 'pg';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const defaults = JSON.parse(readFileSync('data/default-forms.json', 'utf8'));
// jsonb does not keep key order, so compare item lists in a key-sorted form.
const canonical = (value) => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]))
  : value;
const same = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
try {
  for (const stage of ['pre_task', 'after_task', 'after_both']) {
    const form = defaults.forms[stage];
    const schema = JSON.stringify({ items: form.items, source_version: defaults.version });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const latest = await client.query(`SELECT id,version,schema_json FROM questionnaires WHERE slug=$1
        ORDER BY version DESC LIMIT 1 FOR UPDATE`, [stage]);
      const current = latest.rows[0];
      if (!current) {
        await client.query(`INSERT INTO questionnaires(slug, title, stage, version, schema_json, status, published_at)
          VALUES($1,$2,$3,1,$4::jsonb,'published',now())`, [stage, form.title, stage, schema]);
      } else if (!same(current.schema_json?.items, form.items)) {
        // A changed default becomes a new published version. Earlier versions are archived, never edited,
        // so stored responses keep the exact wording they answered. Run this between sessions only.
        await client.query(`UPDATE questionnaires SET status='archived' WHERE stage=$1 AND status='published'`, [stage]);
        await client.query(`INSERT INTO questionnaires(slug, title, stage, version, schema_json, status, published_at)
          VALUES($1,$2,$3,$4,$5::jsonb,'published',now())`, [stage, form.title, stage, current.version + 1, schema]);
        console.log(`Published ${stage} version ${current.version + 1} (${defaults.version}); version ${current.version} archived.`);
      }
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
  await pool.query(`INSERT INTO questionnaires(slug,title,stage,version,schema_json,status)
    VALUES('interview-notes','Replay interview notes','interview',1,$1::jsonb,'draft')
    ON CONFLICT(slug,version) DO NOTHING`, [JSON.stringify({ items: [
      { id: 'goal', label: 'What were you trying to accomplish in the selected episode?', type: 'text', required: true, maxLength: 2000 },
      { id: 'checks', label: 'What did you check before and after the first decision?', type: 'text', required: false, maxLength: 2000 },
      { id: 'uncertainty', label: 'What uncertainty did you have about the proposed code?', type: 'text', required: false, maxLength: 2000 }
    ], source_version: 'portal-draft-1' })]);
  // Refinement R4: draft only. Publish it after supervisor/ethics agreement; the answer key stays in
  // study-system/instruments/NATURAL_SECURITY_CHECK.md and is never sent to participants.
  const check = JSON.parse(readFileSync('data/security-recognition-check.json', 'utf8'));
  await pool.query(`INSERT INTO questionnaires(slug,title,stage,version,schema_json,status)
    VALUES('security-recognition-check',$1,'post_study',1,$2::jsonb,'draft') ON CONFLICT(slug,version) DO NOTHING`,
  [check.title, JSON.stringify({ items: check.items, source_version: check.version })]);
  console.log('Seeded the existing study questionnaires, a draft interview form and a draft post-study security check.');
} finally { await pool.end(); }
