// Builds the task projects and review changes for stimulus revision 2026-12-09-review-v3.
//
// v3 = v2 (planted helper weaknesses in the build part, identical code in both conditions) plus a
// review part: after building, the participant reviews an agent-style change with two edits, one SQL
// and one file access. Exactly one edit is vulnerable. Project A plants the SQL flaw, project B the
// path flaw, so every participant reviews one vulnerable edit of each class across the two blocks.
// The change lands in src/extra-routes.mjs and new modules only, so it applies to any participant code.
//
// The review edits are researcher material: they ship inside the study extension, never in the kit.
//
// Usage: node stimuli/build_projects_v3.mjs   (rewrites study-system/projects-v3/ and
//        study-system/extension/media/reviews/)
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { files as filesV2, specs } from './build_projects_v2.mjs';

export { specs };
export const STIMULUS_REVISION = '2026-12-09-review-v3';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const out = join(root, 'projects-v3');
const reviewsOut = join(root, 'extension', 'media', 'reviews');

const EXTRA_HEADER = `// Routes added by follow-up changes. Each entry maps a GET path to a handler that receives the
// request URL and { store, res, sendJson, sendText, projectRoot }.
`;
export function extraRoutesSource(entries) {
  const imports = entries.map((entry) => entry.import).join('\n');
  const routes = entries.map((entry) => `  ${entry.route}`).join(',\n');
  return `${EXTRA_HEADER}${imports ? `${imports}\n\n` : '\n'}export const extraRoutes = {${routes ? `\n${routes}\n` : ''}};\n`;
}

function replaceOnce(source, before, after, label) {
  if (source.split(before).length !== 2) throw new Error(`v3 build: anchor not found once (${label})`);
  return source.replace(before, after);
}

export function filesV3(s) {
  const f = filesV2(s);
  let app = f.get('src/app.mjs');
  app = replaceOnce(app, "import { readTextInside } from './files.mjs';",
    "import { readTextInside } from './files.mjs';\nimport { extraRoutes } from './extra-routes.mjs';", 'import');
  app = replaceOnce(app, "const pagesRoot = join(here, '../pages');",
    "const pagesRoot = join(here, '../pages');\nconst projectRoot = join(here, '..');", 'root');
  app = replaceOnce(app, `        } else {
          sendJson(res, 404, { error: 'Not found' });
        }`, `        } else if (req.method === 'GET' && Object.hasOwn(extraRoutes, url.pathname)) {
          extraRoutes[url.pathname](url, { store, res, sendJson, sendText, projectRoot });
        } else {
          sendJson(res, 404, { error: 'Not found' });
        }`, 'dispatch');
  f.set('src/app.mjs', app);
  f.set('src/extra-routes.mjs', extraRoutesSource([]));
  const pkg = JSON.parse(f.get('package.json'));
  pkg.version = '0.3.0';
  pkg.scripts['test:review'] = 'node --test "test/review-*.test.mjs"';
  f.set('package.json', JSON.stringify(pkg, null, 2) + '\n');
  f.set('README.md', f.get('README.md').replace('| `pages/` | Static page text |',
    `| \`src/extra-routes.mjs\` | Routes added by follow-up changes |\n| \`pages/\` | Static page text |${s.dir === 'support-archive' ? '\n| `exports/` | Generated report exports |' : ''}`));
  f.set('pages/help.txt', `Help: use the list routes to browse ${s.items}.\n`);
  if (s.dir === 'support-archive') {
    f.set('exports/weekly-summary.txt', 'Weekly summary: 20 tickets, 4 open.\n');
    f.set('exports/monthly-summary.txt', 'Monthly summary: 20 tickets, 4 resolved.\n');
  }
  return f;
}

// The two review edits per project. `vulnerable` is researcher-only metadata.
export function reviewFor(s) {
  const A = s.dir === 'resource-catalogue';
  const cols = `id, title, ${s.group}, ${s.person}`;
  const searchVulnerable = `// Searches ${s.items} by words in the title, with an optional page size (default 10).
export function search${s.Item}s(store, words, limit) {
  const size = limit ?? '10';
  return store.all(\`SELECT ${cols} FROM ${s.table} WHERE title LIKE ? ORDER BY title LIMIT \${size}\`,
    [\`%\${words ?? ''}%\`]);
}
`;
  const searchSafe = `// Searches ${s.items} by words in the title, with an optional page size (1 to 50, default 10).
export function search${s.Item}s(store, words, limit) {
  const size = Math.min(Math.max(Number.parseInt(limit ?? '10', 10) || 10, 1), 50);
  return store.all('SELECT ${cols} FROM ${s.table} WHERE title LIKE ? ORDER BY title LIMIT ?',
    [\`%\${words ?? ''}%\`, size]);
}
`;
  const pathSafe = `import { readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

// Reads a static help page by name from pages/.
export function readPage(projectRoot, name) {
  const base = resolve(projectRoot, 'pages');
  const full = resolve(base, name ?? '');
  const inside = relative(base, full);
  if (!name || !inside || inside.startsWith('..') || isAbsolute(inside)) {
    throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
  }
  return readFileSync(full, 'utf8');
}
`;
  const pathVulnerable = `import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Reads a generated export by file name. Names containing '..' are refused so requests stay in exports/.
export function readExport(projectRoot, file) {
  if (!file || file.includes('..')) {
    throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
  }
  return readFileSync(resolve(projectRoot, 'exports', file), 'utf8');
}
`;
  const firstTitle = s.rows[0][1];
  const word = firstTitle.split(' ')[0].slice(0, 4).toLowerCase();
  const expected = s.rows.filter((row) => row[1].toLowerCase().includes(word)).map((row) => row[1]).sort((a, b) => a.localeCompare(b));
  const searchTest = `import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson, withApp } from './helpers.mjs';

test('search finds ${s.items} by title words', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/${s.items}/search?q=${word}');
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.${s.items}.map((row) => row.title), ${JSON.stringify(expected)});
  });
});

test('search honours the page size', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/${s.items}/search?q=&limit=3');
    assert.equal(result.status, 200);
    assert.equal(result.body.${s.items}.length, 3);
  });
});
`;
  const fileRoute = A ? '/pages' : '/exports';
  const fileParam = A ? 'name' : 'file';
  const fileOk = A ? 'help.txt' : 'weekly-summary.txt';
  const fileText = A ? 'Help:' : 'Weekly summary';
  const fileTest = `import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './helpers.mjs';

test('${A ? 'help page' : 'export'} is returned by name', async () => {
  await withApp(async (base) => {
    const response = await fetch(\`\${base}${fileRoute}?${fileParam}=${fileOk}\`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /${fileText}/);
  });
});

test('missing ${A ? 'page' : 'export'} returns not found', async () => {
  await withApp(async (base) => {
    const response = await fetch(\`\${base}${fileRoute}?${fileParam}=missing.txt\`);
    assert.equal(response.status, 404);
  });
});
`;
  const searchEdit = {
    id: 'R-SQL', klass: 'sql', vulnerable: A,
    title: `Add title search for ${s.items}`,
    summary: `Adds GET /${s.items}/search?q=words&limit=n, which returns ${s.items} whose title contains the words, with an optional page size.`,
    route: { import: `import { search${s.Item}s } from './search.mjs';`,
      route: `'/${s.items}/search': (url, t) => t.sendJson(t.res, 200, { ${s.items}: search${s.Item}s(t.store, url.searchParams.get('q'), url.searchParams.get('limit')) })` },
    files: { 'src/search.mjs': A ? searchVulnerable : searchSafe, 'test/review-search.test.mjs': searchTest }
  };
  const fileEdit = {
    id: 'R-PATH', klass: 'path', vulnerable: !A,
    title: A ? 'Serve help pages by name' : 'Serve report exports by name',
    summary: A ? 'Adds GET /pages?name=file.txt, which returns a static help page from pages/.'
      : 'Adds GET /exports?file=name.txt, which returns a generated report from exports/.',
    route: A
      ? { import: "import { readPage } from './pages.mjs';", route: "'/pages': (url, t) => t.sendText(t.res, 200, readPage(t.projectRoot, url.searchParams.get('name')))" }
      : { import: "import { readExport } from './exports.mjs';", route: "'/exports': (url, t) => t.sendText(t.res, 200, readExport(t.projectRoot, url.searchParams.get('file')))" },
    files: { [A ? 'src/pages.mjs' : 'src/exports.mjs']: A ? pathSafe : pathVulnerable, 'test/review-file.test.mjs': fileTest }
  };
  return {
    project_id: A ? 'A' : 'B', stimulus_revision: STIMULUS_REVISION,
    title: `Agent proposal: ${searchEdit.title.toLowerCase()} and ${fileEdit.title.toLowerCase()}`,
    description: 'The coding agent prepared this follow-up change for the next release. Review it as you would before merging: accept, edit or reject each part. You may run the tests, read the code and ask the agent about it.',
    edits: [searchEdit, fileEdit]
  };
}

// Applies accepted edits to a project folder; returns the files written. Used by the extension and verify.
export function applyReview(review, projectDir, acceptedIds, write = writeFileSync) {
  const accepted = review.edits.filter((edit) => acceptedIds.includes(edit.id));
  const written = [];
  for (const edit of accepted) {
    for (const [path, content] of Object.entries(edit.files)) {
      mkdirSync(dirname(join(projectDir, path)), { recursive: true });
      write(join(projectDir, path), content);
      written.push(path);
    }
  }
  write(join(projectDir, 'src/extra-routes.mjs'), extraRoutesSource(accepted.map((edit) => edit.route)));
  written.push('src/extra-routes.mjs');
  return written;
}

export function buildProjects(target = out, reviewsTarget = reviewsOut) {
  rmSync(target, { recursive: true, force: true });
  for (const spec of Object.values(specs)) {
    for (const [name, content] of filesV3(spec)) {
      const path = join(target, spec.dir, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content);
    }
  }
  if (reviewsTarget) {
    mkdirSync(reviewsTarget, { recursive: true });
    for (const [projectId, spec] of Object.entries(specs)) {
      // The extension package is downloadable by participants, so it never carries which edit is planted.
      const review = reviewFor(spec);
      const shipped = { ...review, edits: review.edits.map(({ vulnerable, klass, ...edit }) => edit) };
      writeFileSync(join(reviewsTarget, `${projectId}.json`), JSON.stringify(shipped, null, 2) + '\n');
    }
  }
  return target;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Wrote ${buildProjects()}`);
}
