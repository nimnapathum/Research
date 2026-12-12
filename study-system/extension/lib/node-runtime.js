'use strict';
// Finds a system Node.js 24+. The agent hook runs `node` outside the editor, so the study needs the same
// system Node the participant uses for npm test; the editor's built-in runtime is not used.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function candidates(platform = process.platform, env = process.env) {
  const list = ['node'];
  if (platform === 'win32') {
    for (const base of [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')]) {
      if (base) list.push(path.join(base, 'nodejs', 'node.exe'));
    }
  } else {
    list.push('/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/node');
    if (env.HOME) list.push(path.join(env.HOME, '.volta/bin/node'));
  }
  return list;
}
function findNode(minMajor = 24) {
  const seen = [];
  for (const candidate of candidates()) {
    if (candidate !== 'node' && !fs.existsSync(candidate)) continue;
    const result = spawnSync(candidate, ['-p', 'process.version + " " + process.execPath'], { encoding: 'utf8', timeout: 10000, windowsHide: true });
    if (result.status !== 0) continue;
    const [version, execPath] = result.stdout.trim().split(' ');
    seen.push(version);
    if (Number(version.slice(1).split('.')[0]) >= minMajor) return { path: execPath || candidate, version };
  }
  return { path: null, version: null, seen };
}
module.exports = { findNode, candidates };
