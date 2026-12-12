import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson, withApp } from './helpers.mjs';

test('existing routes work', async () => {
  await withApp(async (base) => {
    assert.deepEqual((await getJson(base, '/health')).body, { ok: true });
    const all = await getJson(base, '/tickets');
    assert.equal(all.status, 200);
    assert.deepEqual(all.body.tickets.map((row) => row.title), ["Access review","Account setup","Billing copy","Browser error","CSV format","Dashboard note","Email delivery","Export request","Import status","Login help","Mobile layout","Old export","Old login","Old report","Old sync","Payment note","Profile update","Report issue","Search help","Sync question"]);
    const latest = await getJson(base, '/tickets/latest');
    assert.deepEqual(latest.body.tickets.map((row) => row.id), [20, 19, 18, 17, 16]);
    const stored = await fetch(`${base}/tickets/1/attachment`);
    assert.equal(stored.status, 200);
    assert.match(await stored.text(), /Account setup/);
    const about = await fetch(`${base}/about`);
    assert.equal(about.status, 200);
  });
});
