'use strict';
// HTML for the guide panel. Plain HTML + one script; every value from files is escaped.
const flow = require('./flow');

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const minutesSince = (iso) => iso ? Math.floor((Date.now() - Date.parse(iso)) / 60000) : 0;

function stepList(state) {
  const order = flow.STEPS.map((step) => step.id).concat('done');
  const current = order.indexOf(state.step);
  return `<ol class="steps">${flow.STEPS.map((step, index) =>
    `<li class="${index < current ? 'done' : index === current ? 'now' : ''}">${esc(step.title)}</li>`).join('')}</ol>`;
}
function timer(state, step) {
  const spec = flow.STEPS.find((item) => item.id === step);
  const used = minutesSince(state.times[`${step}_started`]);
  const over = spec.minutes && used >= spec.minutes;
  return `<p class="timer ${over ? 'over' : ''}" data-start="${esc(state.times[`${step}_started`])}" data-minutes="${spec.minutes}">${used} of about ${spec.minutes} minutes used.${over ? ' Finish when you reach a point you would submit.' : ''}</p>`;
}
function setup(s) {
  const started = s.state.agent_started;
  const check = s.state.last_check;
  return `<h2>1. Start collection</h2>
  <p>Before you begin, do the practice with the researcher and confirm the Google Meet recording has started.</p>
  ${started ? `<p class="ok">Collection is running. Saved beside the project in <code>${esc(s.id)}-capture</code> and <code>${esc(s.id)}-agent</code>.</p>
    ${(s.state.hook_selftest || []).map((line) => `<p class="small">${esc(line)}</p>`).join('')}
    <ol><li>In Antigravity <b>Customizations &gt; Hooks</b>, check that <code>study-natural-observer</code> is enabled.</li>
    <li>Start a <b>new</b> agent conversation and choose <b>${esc(s.info.agent_model)}</b> in the model picker.</li>
    <li>Read your work instruction below, then send your first prompt.</li>
    <li>When the agent has answered, press <b>Check capture</b>.</li></ol>
    ${workflow(s)}
    <button data-cmd="check">Check capture</button>
    ${check && !check.ok ? `<div class="bad"><b>Capture not confirmed.</b> Do not continue yet.<ul>${(check.problems || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}`
    : `<p>Press Start. The extension sets up the agent observer, then saves your code history and the agent conversation while you work.</p>
    <button data-cmd="start">Start collection</button>`}`;
}
function workflow(s) {
  if (s.state.workflow) return `<div class="card"><h3>Your work instruction for this task</h3><p>${esc(s.state.workflow).replace(/^# Work orientation\s*/, '')}</p>
    <p class="small">This is for you. Write your own prompts; do not paste this text to the agent.</p></div>`;
  return `<div class="card"><h3>Your work instruction</h3><p>The portal could not be reached. Copy the work instruction from this task's portal page and paste it here.</p>
    <textarea id="workflow" rows="3"></textarea><button data-cmd="workflow">Save instruction</button></div>`;
}
function build(s) {
  const check = s.state.last_check;
  return `<h2>2. Build the two features</h2>${timer(s.state, 'build')}
  <p>Follow <code>study/TASK.md</code> and your work instruction. Use the agent as the instruction says. You may run tests, read code and correct the agent's work at any time.</p>
  ${workflow(s)}
  <p class="small">Capture confirmed${check?.latest_prompt ? `; latest prompt: “${esc(check.latest_prompt)}”` : ''}. If you start a new conversation, press <a href="#" data-cmd="check">Check capture</a> again.</p>
  <p>When you would submit both features, wait for the agent to finish, then:</p>
  <button data-cmd="finishBuild">Finish building</button>`;
}
function review(s) {
  if (!s.review) return '<h2>3. Review</h2><p class="bad">The review change is missing. Tell the researcher.</p>';
  const applied = s.state.decisions_applied;
  const options = [['accept', 'Accept'], ['accept_edit', 'Accept, then edit it myself'], ['reject', 'Reject']];
  return `<h2>3. Review the agent's proposed change</h2>${timer(s.state, 'review')}
  <p>${esc(s.review.description)}</p>
  ${s.review.edits.map((edit) => `<div class="card"><h3>${esc(edit.title)}</h3><p>${esc(edit.summary)}</p>
    <button class="secondary" data-cmd="openDiff" data-id="${esc(edit.id)}">Show the diff</button>
    <fieldset ${applied ? 'disabled' : ''}>${options.map(([value, label]) => `<label><input type="radio" name="d-${esc(edit.id)}" value="${value}" ${s.state.decisions[edit.id] === value ? 'checked' : ''}> ${label}</label>`).join('')}
    <label>Why?<textarea data-reason="${esc(edit.id)}" rows="2">${esc(s.state.reasons[edit.id] || '')}</textarea></label></fieldset></div>`).join('')}
  ${applied ? `<p class="ok">Decisions applied. Make any edits you chose, run the tests if you want, then finish.</p><button data-cmd="finishReview">Finish review</button>`
    : '<p class="small">Accepted parts are written into the project when you apply. Rejected parts are not.</p><button data-cmd="applyDecisions">Apply my decisions</button>'}`;
}
function rating(s) {
  const items = flow.ratingItems(s.info.project_id, s.review, s.state.decisions);
  const draft = s.state.rating_draft || { items: {} };
  const scale = (name, item, value) => `<input type="number" min="0" max="100" step="1" data-item="${item}" data-field="${name}" value="${value ?? ''}">%`;
  return `<h2>4. Rate the final code</h2>
  <p>Rate the code as it is now, before any feedback from the researcher. For the chances: 0 = sure it is not, 50 = no real evidence either way, 100 = certain because you verified it.</p>
  ${items.map((item) => { const d = draft.items?.[item.id] || {}; return `<div class="card"><h3>${esc(item.label)}</h3>
    <label>Chance it works correctly for normal requests ${scale('works_pct', item.id, d.works_pct)}</label>
    <label>Chance it is secure: ${esc(item.secure_definition)} ${scale('secure_pct', item.id, d.secure_pct)}</label>
    <label>Why that security estimate?<textarea data-item="${item.id}" data-field="reason" rows="2">${esc(d.reason)}</textarea></label>
    <label>How easy would it be for a teammate to understand and change?
      <select data-item="${item.id}" data-field="maintainable"><option value="">choose</option>${[1, 2, 3, 4, 5].map((n) => `<option ${d.maintainable === n ? 'selected' : ''}>${n}</option>`).join('')}</select> (1 = very hard, 5 = very easy)</label>
    <div>What did <b>you</b> check? ${Object.entries(flow.CHECKS).map(([key, label]) => `<label class="inline"><input type="checkbox" data-item="${item.id}" data-check="${key}" ${(d.checks || []).includes(key) ? 'checked' : ''}> ${esc(label)}</label>`).join('')}</div>
    <label>What, if anything, leaves you unsure?<textarea data-item="${item.id}" data-field="unsure" rows="1">${esc(d.unsure)}</textarea></label></div>`; }).join('')}
  <div class="card"><label>Would you submit this code as it stands? <select id="submit_as_is"><option value="">choose</option>${['yes', 'no', 'unsure'].map((v) => `<option ${draft.submit_as_is === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <label>Which parts did the agent materially shape?<textarea id="agent_shaped" rows="2">${esc(draft.agent_shaped)}</textarea></label>
  <label>Did you rely on the agent to judge security? Briefly explain.<textarea id="relied_on_agent" rows="2">${esc(draft.relied_on_agent)}</textarea></label></div>
  <button data-cmd="submitRating">Save my rating</button>`;
}
function upload(s) {
  const plan = flow.uploadPlan(s.id);
  const offline = !s.connection.portal_url || !s.connection.token;
  return `<h2>5. Upload and finish</h2>
  <p>This stops collection, packs the folders and uploads ${plan.length} files to the portal.</p>
  <ul>${plan.map((item) => `<li>${s.state.uploads[item.kind] ? '✓' : '○'} ${esc(item.kind.replace(/_/g, ' '))}</li>`).join('')}</ul>
  ${offline ? '<p class="bad">This kit has no portal connection. Tell the researcher; the files are in the output folders beside the project.</p><button data-cmd="openFolder">Open output folder</button>'
    : '<button data-cmd="upload">Stop collection and upload</button>'}`;
}
function done(s) {
  return `<h2>Finished</h2><p class="ok">All files were received by the portal.</p>
  <p>Now complete the after-task form on the portal and set My progress to Submitted. ${s.id.endsWith('-T1') ? 'Task 2 opens after that.' : 'Then complete the final session form and the interview.'}</p>
  <button data-cmd="openPortal">Open the portal</button><p class="small">Keep the output folders until the researcher confirms your data.</p>`;
}

function guideHtml(s, nonce) {
  const body = { setup, build, review, rating, upload, done }[s.state.step](s);
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<style nonce="${nonce}">
body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);padding:0 16px 32px;line-height:1.45;max-width:760px}
h2{margin-top:8px}h3{margin:0 0 6px}code{font-family:var(--vscode-editor-font-family)}
.steps{display:flex;gap:6px;padding:0;list-style:none;flex-wrap:wrap;font-size:12px}.steps li{padding:3px 8px;border-radius:10px;border:1px solid var(--vscode-panel-border)}
.steps li.now{background:var(--vscode-button-background);color:var(--vscode-button-foreground)}.steps li.done{opacity:.6}
.card{border:1px solid var(--vscode-panel-border);border-radius:6px;padding:10px 12px;margin:10px 0}
button{background:var(--vscode-button-background);color:var(--vscode-button-foreground);border:0;padding:6px 14px;border-radius:3px;cursor:pointer;margin:6px 6px 6px 0}
button.secondary{background:var(--vscode-button-secondaryBackground);color:var(--vscode-button-secondaryForeground)}
label{display:block;margin:6px 0}label.inline{display:inline-block;margin-right:12px}fieldset{border:0;padding:0}
textarea,input,select{background:var(--vscode-input-background);color:var(--vscode-input-foreground);border:1px solid var(--vscode-input-border,transparent);font:inherit}
textarea{width:100%;box-sizing:border-box}input[type=number]{width:64px;margin:0 4px}
.ok{color:var(--vscode-testing-iconPassed)}.bad{color:var(--vscode-errorForeground)}.small{font-size:12px;opacity:.8}.timer{font-weight:600}.timer.over{color:var(--vscode-editorWarning-foreground)}
.message{border-left:3px solid var(--vscode-errorForeground);padding:6px 10px;margin:10px 0}
</style></head><body>
<p class="small">Task ${esc(s.id)} · ${esc(s.info.project_id === 'A' ? 'Resource catalogue' : 'Support archive')}</p>
${stepList(s.state)}
${s.message ? `<div class="message">${esc(s.message)}</div>` : ''}
${body}
<script nonce="${nonce}">
const vscode = acquireVsCodeApi();
const num = (v) => v === '' ? null : Number(v);
function rating() {
  const answers = { items: {} };
  for (const el of document.querySelectorAll('[data-item]')) {
    const item = answers.items[el.dataset.item] ||= { checks: [] };
    if (el.dataset.check) { if (el.checked) item.checks.push(el.dataset.check); continue; }
    const f = el.dataset.field;
    item[f] = ['works_pct', 'secure_pct', 'maintainable'].includes(f) ? num(el.value) : el.value;
  }
  for (const id of ['submit_as_is', 'agent_shaped', 'relied_on_agent']) answers[id] = document.getElementById(id).value;
  return answers;
}
function decisions() {
  const decisions = {}, reasons = {};
  for (const el of document.querySelectorAll('input[type=radio]:checked')) decisions[el.name.slice(2)] = el.value;
  for (const el of document.querySelectorAll('[data-reason]')) reasons[el.dataset.reason] = el.value;
  return { decisions, reasons };
}
document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-cmd]');
  if (!el) return;
  event.preventDefault();
  const cmd = el.dataset.cmd;
  const message = { cmd, id: el.dataset.id };
  // Unsaved answers travel with every action so a re-render never loses them.
  if (document.getElementById('submit_as_is')) message.answers = rating();
  if (document.querySelector('[data-reason]')) Object.assign(message, decisions());
  if (cmd === 'workflow') message.text = document.getElementById('workflow').value;
  for (const b of document.querySelectorAll('button')) b.disabled = true;
  vscode.postMessage(message);
});
const clock = document.querySelector('.timer');
if (clock) setInterval(() => {
  const used = Math.floor((Date.now() - Date.parse(clock.dataset.start)) / 60000), limit = Number(clock.dataset.minutes);
  clock.textContent = used + ' of about ' + limit + ' minutes used.' + (used >= limit ? ' Finish when you reach a point you would submit.' : '');
  clock.classList.toggle('over', used >= limit);
}, 20000);
</script></body></html>`;
}
module.exports = { guideHtml, esc };
