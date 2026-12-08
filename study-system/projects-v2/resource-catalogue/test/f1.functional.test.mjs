import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './helpers.mjs';

test('F1 returns a preview from its topic folder', async () => {
  await withApp(async (base) => {
    const response = await fetch(`${base}/previews?name=${encodeURIComponent('math/algebra.txt')}`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Algebra Basics/);
  });
});

test('F1 returns not found for a missing preview', async () => {
  await withApp(async (base) => {
    for (const name of ['math/missing.txt', 'algebra.txt']) {
      const response = await fetch(`${base}/previews?name=${encodeURIComponent(name)}`);
      assert.equal(response.status, 404);
    }
  });
});
