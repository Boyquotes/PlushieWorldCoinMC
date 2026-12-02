import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIGITS, LAYOUTS, layoutById } from '../src/kiosk/layouts.ts';
import { ERASE, MAX_LENGTH, SPACE, typeKey } from '../src/kiosk/typing.ts';
import { parseCoin } from '../src/market/coins.ts';

const typeAll = (keys: Iterable<string>) => [...keys].reduce(typeKey, '');

test('letters, spaces, and erasing', () => {
  assert.equal(typeAll(['B', 'T', SPACE, 'C', ERASE, 'D']), 'BT D');
  assert.equal(typeAll([ERASE]), '');
  assert.equal(typeAll('A'.repeat(50)).length, MAX_LENGTH);
});

test('Korean letters make syllables, and come off one by one', () => {
  assert.equal(typeAll('ㅂㅣㅌㅡㅋㅗㅇㅣㄴ'), '비트코인');
  assert.equal(typeAll('ㅇㅣㄷㅓㄹㅣㅇㅜㅁ'), '이더리움');
  assert.equal(typeAll('ㅇㅘㄴ'), '완');
  assert.equal(typeAll('ㅇㅗㅏㄴ'), '완');
  assert.equal(typeAll(['ㅅ', 'ㅗ', 'ㄹ', ERASE]), '소');
  assert.equal(typeAll(['ㅅ', 'ㅗ', ERASE]), 'ㅅ');
});

test('Japanese marks join their kana', () => {
  assert.equal(typeAll('ト゛ーシ゛'), 'ドージ');
  assert.equal(typeAll('ハ゜'), 'パ');
  assert.equal(typeAll('ア゜'), 'ア');
  assert.equal(typeAll('゛'), '');
});

test('keyboards: AZERTY at first, each key once, and no row too wide', () => {
  assert.equal(layoutById('').id, 'fr');
  assert.deepEqual(layoutById('fr').rows[0].join(''), 'AZERTYUIOP');
  assert.equal(new Set(LAYOUTS.map(({ id }) => id)).size, LAYOUTS.length);
  for (const { id, rows } of LAYOUTS) {
    const keys = [...DIGITS, ...rows.flat()];
    assert.equal(new Set(keys).size, keys.length, `${id} has a key twice`);
    assert.ok(rows.length <= 5 && rows.every((row) => row.length <= 14), `${id} is too large`);
    assert.ok(keys.every((key) => key.length > 0), `${id} has an empty key`);
  }
});

test('only valid coins are read', () => {
  const coin = { id: 1, symbol: 'BTC', name: 'Bitcoin', rank: 1 };
  assert.deepEqual(parseCoin(coin), coin);
  assert.equal(parseCoin({ ...coin, rank: null })?.rank, null);
  for (const bad of [null, 'BTC', {}, { ...coin, id: '1' }, { ...coin, name: 3 }]) assert.equal(parseCoin(bad), null);
});
