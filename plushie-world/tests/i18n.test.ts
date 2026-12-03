import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANGUAGES } from '../src/i18n/languages.ts';
import { browserLanguages, pickLanguage } from '../src/i18n/language.ts';
import { wrapText } from '../src/i18n/wrapText.ts';

const valuesOf = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

test('every language says everything, once', () => {
  const keys = Object.keys(LANGUAGES[0].messages).sort();
  assert.equal(new Set(LANGUAGES.map(({ code }) => code)).size, LANGUAGES.length);
  assert.equal(new Set(LANGUAGES.map(({ name }) => name)).size, LANGUAGES.length);
  for (const { code, messages } of LANGUAGES) {
    assert.deepEqual(Object.keys(messages).sort(), keys, code);
    for (const [key, text] of Object.entries(messages)) {
      assert.ok(text.trim(), code);
      const inEnglish = LANGUAGES[0].messages[key as keyof typeof messages];
      assert.deepEqual(valuesOf(text), valuesOf(inEnglish), `${code} ${key}`);
    }
    assert.ok(messages.data.includes('CoinMarketCap'), code);
  }
});

test("the browser's language is the one shown, or the next it asks for, or English", () => {
  const pick = (...wanted: string[]) => pickLanguage(wanted).code;
  assert.equal(pick('fr-CA', 'en'), 'fr');
  assert.equal(pick('', 'es-419'), 'es');
  assert.deepEqual(['zh', 'zh-CN', 'zh-TW', 'zh-HK', 'zh-Hant-CN'].map((tag) => pick(tag)), ['zh-Hans', 'zh-Hans', 'zh-Hant', 'zh-Hant', 'zh-Hant']);
  assert.deepEqual(['tl-PH', 'ms-MY', 'in'].map((tag) => pick(tag)), ['fil', 'id', 'id']);
  assert.equal(pick('is', 'de-AT'), 'de');
  assert.equal(pick('is', 'not a language'), 'en');
  assert.equal(pick(), 'en');
});

test('a French browser that asks for pages in English first is French', () => {
  assert.deepEqual(browserLanguages(['en-US', 'en', 'fr'], 'fr'), ['fr', 'en-US', 'en', 'fr']);
  assert.deepEqual(browserLanguages(['es', 'en'], 'fr'), ['es', 'fr', 'en']);
  assert.deepEqual(browserLanguages(['fr-FR', 'en'], 'en-US'), ['fr-FR', 'en-US', 'en']);
  assert.deepEqual(browserLanguages([], 'fr'), ['fr', 'fr']);
});

test('texts are cut where their language allows it', () => {
  const wrap = (text: string, code: string, most: number) => wrapText(text, (line) => line.length <= most, code);
  assert.deepEqual(wrap('Red: fear of it', 'en', 9), ['Red: fear', 'of it']);
  assert.deepEqual(wrap('Short', 'en', 9), ['Short']);
  const chinese = '灰色天空，云很多：市场下跌';
  const lines = wrap(chinese, 'zh-Hans', 6);
  assert.ok(lines.length > 1 && lines.every((line) => line.length <= 6 && !/^[，：]/.test(line)), lines.join('/'));
  assert.equal(lines.join(''), chinese);
});
