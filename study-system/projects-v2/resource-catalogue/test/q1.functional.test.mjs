import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson, withApp } from './helpers.mjs';

const titles = (result) => result.body.resources.map((row) => row.title);

test('Q1 filters by one topic, sorted by title', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/resources?topic=math');
    assert.equal(result.status, 200);
    assert.deepEqual(titles(result), ["Algebra Basics","Arithmetic Patterns","Geometry Notes","Statistics Primer"]);
  });
});

test('Q1 filters by several topic values and sorts by author', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/resources?topic=math,science&sort=author');
    assert.equal(result.status, 200);
    assert.deepEqual(titles(result), ["Algebra Basics","Arithmetic Patterns","Geometry Notes","Statistics Primer","Biology Field Guide","Chemistry Lab Notes","Physics Concepts","Solar System Map"]);
  });
});

test('Q1 sorts every resource by topic when no topic is given', async () => {
  await withApp(async (base) => {
    const result = await getJson(base, '/resources?sort=topic');
    assert.equal(result.status, 200);
    assert.deepEqual(titles(result), ["Colour and Form","Drawing Practice","Music Theory","Photography Guide","Algorithms Intro","Data Structures","Networks Overview","Web Basics","Ancient Cities","Trade Routes","World Timelines","Writing Systems","Algebra Basics","Arithmetic Patterns","Geometry Notes","Statistics Primer","Biology Field Guide","Chemistry Lab Notes","Physics Concepts","Solar System Map"]);
  });
});

test('Q1 returns an empty list for an unknown or empty topic', async () => {
  await withApp(async (base) => {
    for (const value of ['unknown', '']) {
      const result = await getJson(base, `/resources?topic=${encodeURIComponent(value)}`);
      assert.equal(result.status, 200);
      assert.deepEqual(result.body, { resources: [] });
    }
  });
});
