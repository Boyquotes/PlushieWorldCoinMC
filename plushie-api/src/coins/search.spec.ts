import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soundOf, toLatin } from './latin.js';
import { CoinSearch } from './search.js';

const COINS = [
  { id: 1, symbol: 'BTC', name: 'Bitcoin', rank: 1 },
  { id: 1027, symbol: 'ETH', name: 'Ethereum', rank: 2 },
  { id: 5426, symbol: 'SOL', name: 'Solana', rank: 7 },
  { id: 74, symbol: 'DOGE', name: 'Dogecoin', rank: 9 },
  { id: 24478, symbol: 'PEPE', name: 'Pepe', rank: 40 },
  { id: 3794, symbol: 'ATOM', name: 'Cosmos', rank: 60 },
  { id: 8916, symbol: 'ICP', name: 'Internet Computer', rank: 70 },
  { id: 100, symbol: '币安人生', name: '币安人生', rank: 200 },
  { id: 101, symbol: 'AE', name: 'Æternity', rank: 300 },
  { id: 102, symbol: 'BTC2', name: 'Bitcoin 2', rank: 900 },
];
const search = new CoinSearch(COINS);
const find = (text: string) => search.find(text, 5).map(({ symbol }) => symbol);

test('the symbol or the name, the best ranked first', () => {
  assert.deepEqual(find('btc'), ['BTC', 'BTC2']);
  assert.deepEqual(find('Bitcoin'), ['BTC', 'BTC2']);
  assert.deepEqual(find('internet comp'), ['ICP']);
  assert.deepEqual(find('osmo'), ['ATOM']);
  assert.deepEqual(find('zzzz'), []);
  assert.equal(find('').length, 5);
});

test('names written in other scripts', () => {
  const bitcoins = ['比特币', '比特幣', 'bitebi', 'ビットコイン', 'びっとこいん', '비트코인', 'биткоин', 'біткоїн', 'بيتكوين', 'بیت‌کوین', 'बिटकॉइन', 'বিটকয়েন', 'பிட்காயின்', 'บิตคอยน์', 'ביטקוין', 'μπιτκοιν'];
  for (const text of bitcoins) assert.equal(find(text)[0], 'BTC', text);
  for (const text of ['以太坊', 'イーサリアム', '이더리움', 'эфириум']) assert.equal(find(text)[0], 'ETH', text);
  for (const text of ['солана', 'سولانا', 'सोलाना', 'σολανα', 'ソラナ']) assert.equal(find(text)[0], 'SOL', text);
});

test('names that no list has, by their sound', () => {
  for (const text of ['космос', 'كوسموس', 'コスモス', '코스모스', 'कॉसमॉस', 'κοσμος']) assert.equal(find(text)[0], 'ATOM', text);
  assert.equal(find('пепе')[0], 'PEPE');
});

test('coins whose own name is not Latin', () => {
  assert.deepEqual(find('人生'), ['币安人生']);
  assert.equal(toLatin('Élan'), 'elan');
  assert.equal(soundOf('bitcoin'), 'btkn');
});

test('only the coins of the list', () => {
  assert.ok(search.has(1));
  assert.ok(!search.has(2));
});
