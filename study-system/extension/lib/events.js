'use strict';
// Append-only event log beside the project. Paths are project-relative; nothing outside the project is
// recorded. Visible ranges are merged per editor and written when the view changes or after 2 s still.
const fs = require('node:fs');
const path = require('node:path');

const MAX_EVENTS = 100000;
class EventLog {
  constructor(file, base) {
    this.file = file; this.base = base; this.count = 0; this.view = null;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file)) this.count = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length;
  }
  write(type, data = {}, at = new Date()) {
    if (this.count >= MAX_EVENTS) return false;
    fs.appendFileSync(this.file, JSON.stringify({ at: at.toISOString(), type, ...data }) + '\n', { mode: 0o600 });
    this.count += 1;
    return true;
  }
  relative(fsPath) {
    if (!fsPath) return null;
    const rel = path.relative(this.base, fsPath);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
    if (/^(node_modules|\.git|\.study-observer|\.agents)([\\/]|$)/.test(rel)) return null;
    return rel.split(path.sep).join('/');
  }
  // Called on every visible-range change; closes the previous view when the file or lines change.
  viewing(fsPath, ranges, at = Date.now()) {
    const file = this.relative(fsPath);
    const lines = (ranges || []).map((range) => [range[0] + 1, range[1] + 1]);
    const key = file ? `${file}:${JSON.stringify(lines)}` : null;
    if (this.view && this.view.key === key) return;
    this.flushView(at);
    if (file) this.view = { key, file, lines, start: at };
  }
  flushView(at = Date.now()) {
    if (!this.view) return;
    const ms = at - this.view.start;
    if (ms >= 2000) this.write('view', { file: this.view.file, lines: this.view.lines, ms }, new Date(this.view.start));
    this.view = null;
  }
}
module.exports = { EventLog, MAX_EVENTS };
