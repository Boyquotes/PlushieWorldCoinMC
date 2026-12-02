// What a key of the kiosk does to the text. Japanese marks and Korean letters join what is before them.

export const ERASE = '⌫';
export const SPACE = '␣';
export const MAX_LENGTH = 24;

/** The Japanese marks' keys, and their characters that join a kana. */
const MARKS: Readonly<Record<string, string>> = { '゛': '゙', '゜': '゚' };

const STARTS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const ENDS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
/** Two vowels that make one. */
const VOWEL_PAIRS: Readonly<Record<string, string>> = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' };
/** Korean syllables: from the first of Unicode's, as many as there are, each with or without an end. */
const FIRST_SYLLABLE = 0xac00;
const SYLLABLES = STARTS.length * VOWELS.length * ENDS.length;

/** The text once this key is pressed. */
export function typeKey(text: string, key: string): string {
  if (key === ERASE) return erase(text);
  const typed = key in MARKS ? addMark(text, MARKS[key]) : composeKorean(text + (key === SPACE ? ' ' : key));
  return [...typed].length > MAX_LENGTH ? text : typed;
}

/** Korean syllables lose their last letter, others go whole. */
function erase(text: string): string {
  const letters = [...text];
  const last = letters.pop() ?? '';
  const parts = splitSyllable(last);
  return letters.join('') + (parts.length > 1 ? composeKorean(parts.slice(0, -1).join('')) : '');
}

/** Nothing changes when the last kana cannot have this mark. */
function addMark(text: string, mark: string): string {
  const letters = [...text];
  const joined = ((letters.pop() ?? '') + mark).normalize('NFC');
  return [...joined].length === 1 && joined !== mark ? letters.join('') + joined : text;
}

/** A syllable's letters; another character is itself. */
function splitSyllable(character: string): string[] {
  const code = (character.codePointAt(0) ?? 0) - FIRST_SYLLABLE;
  if (code < 0 || code >= SYLLABLES) return [character];
  const end = ENDS[code % ENDS.length];
  const vowel = VOWELS[Math.floor(code / ENDS.length) % VOWELS.length];
  const start = STARTS[Math.floor(code / (ENDS.length * VOWELS.length))];
  return [start, vowel, end].filter(Boolean);
}

/** Korean letters put together in syllables; other text stays as it is. */
export function composeKorean(text: string): string {
  const letters = joinVowels([...text].flatMap(splitSyllable));
  let composed = '';
  for (let i = 0; i < letters.length; ) {
    const start = STARTS.indexOf(letters[i]);
    const vowel = VOWELS.indexOf(letters[i + 1]);
    if (start < 0 || vowel < 0) {
      composed += letters[i++];
      continue;
    }
    // A letter before a vowel starts the next syllable instead of ending this one.
    const startsNext = VOWELS.includes(letters[i + 3]);
    const end = i + 2 < letters.length && !startsNext ? Math.max(0, ENDS.indexOf(letters[i + 2])) : 0;
    composed += String.fromCodePoint(FIRST_SYLLABLE + (start * VOWELS.length + vowel) * ENDS.length + end);
    i += end > 0 ? 3 : 2;
  }
  return composed;
}

function joinVowels(letters: string[]): string[] {
  const joined: string[] = [];
  for (const letter of letters) {
    const pair = VOWEL_PAIRS[`${joined.at(-1) ?? ''}${letter}`];
    if (pair) joined[joined.length - 1] = pair;
    else joined.push(letter);
  }
  return joined;
}
