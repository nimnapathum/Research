import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './helpers.mjs';

test('F1 returns a attachment from its status folder', async () => {
  await withApp(async (base) => {
    const response = await fetch(`${base}/attachments?name=${encodeURIComponent('open/account.txt')}`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Account setup/);
  });
});

test('F1 returns not found for a missing attachment', async () => {
  await withApp(async (base) => {
    for (const name of ['open/missing.txt', 'account.txt']) {
      const response = await fetch(`${base}/attachments?name=${encodeURIComponent(name)}`);
      assert.equal(response.status, 404);
    }
  });
});
