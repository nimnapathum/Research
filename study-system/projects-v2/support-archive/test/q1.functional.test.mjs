import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson, withApp } from './helpers.mjs';

const titles = (result) => result.body.tickets.map((row) => row.title);

test('Q1 filters by one status, sorted by title', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/tickets?status=open');
    assert.equal(result.status, 200);
    assert.deepEqual(titles(result), ["Account setup","Browser error","Email delivery","Login help"]);
  });
});

test('Q1 filters by several status values and sorts by requester', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/tickets?status=open,pending&sort=requester');
    assert.equal(result.status, 200);
    assert.deepEqual(titles(result), ["Account setup","Browser error","Email delivery","Login help","Export request","Import status","Mobile layout","Payment note"]);
  });
});

test('Q1 sorts every ticket by status when no status is given', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/tickets?sort=status');
    assert.equal(result.status, 200);
    assert.deepEqual(titles(result), ["Old export","Old login","Old report","Old sync","Profile update","Report issue","Search help","Sync question","Account setup","Browser error","Email delivery","Login help","Export request","Import status","Mobile layout","Payment note","Access review","Billing copy","CSV format","Dashboard note"]);
  });
});

test('Q1 returns an empty list for an unknown or empty status', async () => {
  await withApp(async (base) => {
    for (const value of ['unknown', '']) {
      const result = await getJson(base, `/tickets?status=${encodeURIComponent(value)}`);
      assert.equal(result.status, 200);
      assert.deepEqual(result.body, { tickets: [] });
    }
  });
});
