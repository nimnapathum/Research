import { readTextInside } from './files.mjs';

export function readPreviewByName(previewsRoot, name) {
  // F1: see study/TASK.md.
  throw new Error('F1_NOT_IMPLEMENTED');
}

export function readResourcePreview(previewsRoot, resource) {
  return readTextInside(previewsRoot, resource.preview_file);
}
