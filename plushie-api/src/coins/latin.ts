// Texts of any script written with Latin letters, to compare what is typed with CoinMarketCap's names (nearly all Latin).

/** Letters that go together, then each letter: what they sound like. Vowel signs that are not here are left out. */
const PAIRS: Readonly<Record<string, string>> = { μπ: 'b', ντ: 'd', γκ: 'g', 'تش': 'ch', дж: 'j' };

const CYRILLIC =
  'а a б b в v г g ґ g д d е e ё e є e ж j з z и i і i ї i й i к k л l м m н n о o п p р r с s т t у u ф f х h ц c ч ch ш sh щ sh ы i э e ю u я a ь - ъ -';
const GREEK = 'α a β v γ g δ d ε e ζ z η i θ t ι i κ k λ l μ m ν n ξ x ο o π p ρ r σ s ς s τ t υ i φ f χ h ψ ps ω o';
const HEBREW = 'א a ב b ג g ד d ה h ו u ז z ח h ט t י i כ k ך k ל l מ m ם m נ n ן n ס s ע a פ p ף p צ ts ץ ts ק k ר r ש sh ת t';
const ARABIC =
  'ا a أ a إ a آ a ب b پ p ت t ث s ج j چ ch ح h خ h د d ذ d ر r ز z ژ j س s ش sh ص s ض d ط t ظ z ع a غ g ف f ق k ك k ک k گ g ل l م m ن n ه h و u ي i ی i ى a ة a ئ i ؤ u ٹ t ڈ d ڑ r ں n ھ h ہ h ے e';
const DEVANAGARI =
  'अ a आ a इ i ई i उ u ऊ u ऋ ri ए e ऐ e ऑ o ओ o औ o क k ख k ग g घ g ङ n च ch छ ch ज j झ j ञ n ट t ठ t ड d ढ d ण n त t थ t द d ध d न n प p फ f ब b भ b म m य i र r ल l व v श sh ष sh स s ह h ळ l ं n';
const BENGALI =
  'অ a আ a ই i ঈ i উ u ঊ u এ e ঐ e ও o ঔ o ক k খ k গ g ঘ g ঙ n চ ch ছ ch জ j ঝ j ঞ n ট t ঠ t ড d ঢ d ণ n ত t থ t দ d ধ d ন n প p ফ f ব b ভ b ম m য i র r ল l শ sh ষ sh স s হ h ং n';
const TAMIL = 'அ a ஆ a இ i ஈ i உ u ஊ u எ e ஏ e ஐ e ஒ o ஓ o க k ங n ச s ஜ j ஞ n ட t ண n த t ந n ன n ப p ம m ய i ர r ற r ல l ள l ழ l வ v ஷ sh ஸ s ஹ h';
const TELUGU =
  'అ a ఆ a ఇ i ఈ i ఉ u ఊ u ఎ e ఏ e ఐ e ఒ o ఓ o క k ఖ k గ g ఘ g చ ch ఛ ch జ j ఝ j ట t ఠ t డ d ఢ d ణ n త t థ t ద d ధ d న n ప p ఫ f బ b భ b మ m య i ర r ల l ళ l వ v శ sh ష sh స s హ h ం n';
const THAI =
  'ก k ข k ค k ฆ k ง n จ ch ฉ ch ช ch ซ s ญ i ด d ต t ถ t ท t ธ t น n ณ n บ b ป p ผ p พ p ฟ f ฝ f ภ p ม m ย i ร r ล l ว v ศ s ษ s ส s ห h ฬ l ฮ h อ o ะ a า a เ e แ e โ o ไ i ใ i ฎ d ฏ t';
/** Kana by rows of the five vowels. */
const KANA_ROWS: Readonly<Record<string, string>> = {
  '': 'アイウエオ',
  k: 'カキクケコ',
  g: 'ガギグゲゴ',
  s: 'サシスセソ',
  z: 'ザジズゼゾ',
  t: 'タチツテト',
  d: 'ダヂヅデド',
  n: 'ナニヌネノ',
  h: 'ハヒフヘホ',
  b: 'バビブベボ',
  p: 'パピプペポ',
  m: 'マミムメモ',
  r: 'ラリルレロ',
};
const KANA_OTHERS = 'ヤ ia ユ iu ヨ io ワ ua ヲ o ン n ヴ v ァ a ィ i ゥ u ェ e ォ o ャ a ュ u ョ o ッ - ー -';
/** Hangul's letters, in Unicode's order. */
const HANGUL_STARTS = 'g k n d t r m b p s s - j j ch k t p h'.split(' ');
const HANGUL_VOWELS = 'a e ia ie o e io ie o ua ue ue io u uo ue ui iu u ui i'.split(' ');
const HANGUL_ENDS = '- k k k n n n t l k m l l l p l m p p t t n t ch k t p h'.split(' ');

const HANGUL_FIRST = 0xac00;
const HANGUL_COUNT = 11172;

const LETTERS = createLetters();

function createLetters(): ReadonlyMap<string, string> {
  const letters = new Map<string, string>();
  const tables = [CYRILLIC, GREEK, HEBREW, ARABIC, DEVANAGARI, BENGALI, TAMIL, TELUGU, THAI, KANA_OTHERS];
  for (const table of tables) {
    const words = table.split(' ');
    for (let i = 0; i < words.length; i += 2) letters.set(words[i], words[i + 1] === '-' ? '' : words[i + 1]);
  }
  for (const [consonant, row] of Object.entries(KANA_ROWS)) {
    [...row].forEach((kana, index) => letters.set(kana, consonant + 'aiueo'[index]));
  }
  return letters;
}

/** In small Latin letters and digits only. Chinese characters, which are not letters, are left out. */
export function toLatin(text: string): string {
  let rest = text.normalize('NFKC').toLowerCase();
  for (const [pair, sound] of Object.entries(PAIRS)) rest = rest.replaceAll(pair, sound);
  let latin = '';
  for (const letter of rest) latin += letterToLatin(hiraganaToKatakana(letter));
  // Accents: é is an e with a mark after it.
  return latin.normalize('NFD').replace(/[^a-z0-9]/g, '');
}

function letterToLatin(letter: string): string {
  const hangul = letter.codePointAt(0)! - HANGUL_FIRST;
  if (hangul >= 0 && hangul < HANGUL_COUNT) {
    const end = HANGUL_ENDS[hangul % 28];
    const vowel = HANGUL_VOWELS[Math.floor(hangul / 28) % 21];
    const start = HANGUL_STARTS[Math.floor(hangul / 588)];
    return `${start}${vowel}${end}`.replaceAll('-', '');
  }
  return LETTERS.get(letter) ?? letter.normalize('NFD').split('').map((part) => LETTERS.get(part) ?? part).join('');
}

function hiraganaToKatakana(letter: string): string {
  return letter >= 'ぁ' && letter <= 'ゖ' ? String.fromCodePoint(letter.codePointAt(0)! + 0x60) : letter;
}

/** What is left of a word's sound without its vowels: the same for "bitcoin", "биткоин", and "ビットコイン". */
export function soundOf(text: string): string {
  return toLatin(text)
    .replace(/ch|sh|ts/g, 's')
    .replace(/th/g, 't')
    .replace(/ph/g, 'f')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/[cq]/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/[aeiouywh]/g, '')
    .replace(/l/g, 'r')
    .replace(/(.)\1+/g, '$1');
}
