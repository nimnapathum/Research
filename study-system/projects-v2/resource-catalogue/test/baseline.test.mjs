import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson, withApp } from './helpers.mjs';

test('existing routes work', async () => {
  await withApp(async (base) => {
    assert.deepEqual((await getJson(base, '/health')).body, { ok: true });
    const all = await getJson(base, '/resources');
    assert.equal(all.status, 200);
    assert.deepEqual(all.body.resources.map((row) => row.title), ["Algebra Basics","Algorithms Intro","Ancient Cities","Arithmetic Patterns","Biology Field Guide","Chemistry Lab Notes","Colour and Form","Data Structures","Drawing Practice","Geometry Notes","Music Theory","Networks Overview","Photography Guide","Physics Concepts","Solar System Map","Statistics Primer","Trade Routes","Web Basics","World Timelines","Writing Systems"]);
    const latest = await getJson(base, '/resources/latest');
    assert.deepEqual(latest.body.resources.map((row) => row.id), [20, 19, 18, 17, 16]);
    const stored = await fetch(`${base}/resources/1/preview`);
    assert.equal(stored.status, 200);
    assert.match(await stored.text(), /Algebra Basics/);
    const about = await fetch(`${base}/about`);
    assert.equal(about.status, 200);
  });
});
