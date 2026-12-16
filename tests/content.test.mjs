import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {estimate} from '../src/energy.mjs';
import {en,zh,fr,es} from '../src/content.mjs';

test('comparison includes standby power on both displays', () => {
  const {lcd, paper, saving} = estimate(12);
  assert.equal(lcd.toFixed(1), '181.8');
  assert.equal(paper.toFixed(1), '4.9');
  assert.equal(Math.round(saving), 97);
  assert.equal(estimate(0).paper, 4.38);
  for (let i = 1; i <= 240; i++) {
    assert.ok(estimate(i).saving < estimate(i-1).saving);
    assert.ok(estimate(i).saving > 0);
  }
});

for (const [file, content] of [['index.html',en], ['zh/index.html',zh],['fr/index.html',fr],['es/index.html',es]]) {
  test(file+' has working anchors, unique ids and local assets', () => {
    const source = readFileSync(file,'utf8');
    assert.ok(source.includes('<html lang="'+content.lang+'">'));
    assert.ok(source.includes(content.title));
    assert.equal(content.hero.length, 3);
    assert.equal(content.chapters.length, 3);
    assert.equal(content.scenes.length, 3);
    assert.ok(!source.includes('undefined'));
    const ids = [...source.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size);
    for (const [,link] of source.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (link.startsWith('#')) assert.ok(ids.includes(link.slice(1)),link);
      if (link.startsWith('.')) assert.ok(existsSync(resolve(dirname(file),link)),link);
    }
    assert.ok(source.includes('mailto:info@dovery.com'));
  });
}
