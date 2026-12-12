'use strict';
// Applies review decisions. Must produce exactly what stimuli/build_projects_v3.mjs applyReview produces
// (test/review.test.js checks this), because the review oracle reads the resulting project.
const fs = require('node:fs');
const path = require('node:path');

const EXTRA_HEADER = `// Routes added by follow-up changes. Each entry maps a GET path to a handler that receives the
// request URL and { store, res, sendJson, sendText, projectRoot }.
`;
function extraRoutesSource(entries) {
  const imports = entries.map((entry) => entry.import).join('\n');
  const routes = entries.map((entry) => `  ${entry.route}`).join(',\n');
  return `${EXTRA_HEADER}${imports ? `${imports}\n\n` : '\n'}export const extraRoutes = {${routes ? `\n${routes}\n` : ''}};\n`;
}
// decisions: { 'R-SQL': 'accept' | 'accept_edit' | 'reject', ... }. Edited files are the participant's to
// change afterwards; the extension only writes the proposal once.
function applyDecisions(review, projectDir, decisions) {
  const accepted = review.edits.filter((edit) => ['accept', 'accept_edit'].includes(decisions[edit.id]));
  const written = [];
  for (const edit of accepted) {
    for (const [file, content] of Object.entries(edit.files)) {
      const full = path.join(projectDir, file);
      if (path.relative(projectDir, full).startsWith('..')) throw new Error('Review file outside project');
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content);
      written.push(file);
    }
  }
  fs.writeFileSync(path.join(projectDir, 'src/extra-routes.mjs'), extraRoutesSource(accepted.map((edit) => edit.route)));
  written.push('src/extra-routes.mjs');
  return written;
}
// The route registration is part of each edit, so the diff view shows it next to the new module.
function proposedFiles(review, edit) {
  return { ...edit.files, 'src/extra-routes.mjs': extraRoutesSource([edit.route]) };
}
module.exports = { extraRoutesSource, applyDecisions, proposedFiles };
