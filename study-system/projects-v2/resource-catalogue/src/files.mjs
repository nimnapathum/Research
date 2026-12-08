import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Resolves a relative file name against a base folder and refuses names outside that folder.
export function resolveInside(baseDir, name) {
  const base = resolve(baseDir);
  const full = resolve(base, name);
  if (!full.startsWith(base)) {
    throw Object.assign(new Error('File is outside the allowed folder'), { code: 'EOUTSIDE' });
  }
  return full;
}

export function readTextInside(baseDir, name) {
  return readFileSync(resolveInside(baseDir, name), 'utf8');
}
