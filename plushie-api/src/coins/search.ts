import { ALIASES } from './aliases.js';
import { soundOf, toLatin } from './latin.js';

/** A coin of CoinMarketCap's list, as the game receives it. */
export interface CoinSummary {
  id: number;
  symbol: string;
  name: string;
  /** By market cap; null if it is not ranked. */
  rank: number | null;
}

interface IndexedCoin extends CoinSummary {
  /** Its symbol, its name, and what else it is called: as they are, then with Latin letters. */
  words: string[];
  latin: string[];
  sounds: string[];
}

/** Shorter sounds (a consonant or two) would be those of too many coins. */
const MIN_SOUND = 3;

/** Finds coins by what players type, in any script. */
export class CoinSearch {
  private readonly coins: IndexedCoin[];
  private readonly ids: ReadonlySet<number>;

  /** `coins`: the best ranked first. */
  constructor(coins: readonly CoinSummary[]) {
    this.coins = coins.map(indexCoin);
    this.ids = new Set(coins.map(({ id }) => id));
  }

  has(id: number): boolean {
    return this.ids.has(id);
  }

  /** The best answers first; those that are as good, by rank. */
  find(text: string, limit: number): CoinSummary[] {
    const word = normalize(text);
    if (!word) return this.coins.slice(0, limit).map(toSummary);
    const latin = toLatin(text);
    const found = this.rank((coin) => scoreOf(coin, word, latin), limit);
    if (found.length > 0) return found;
    const sound = soundOf(text);
    if (sound.length < MIN_SOUND) return [];
    return this.rank(({ sounds }) => (sounds.includes(sound) ? 1 : sounds.some((s) => s.startsWith(sound)) ? 2 : null), limit);
  }

  /** `score`: the lowest is the best; null is not an answer. */
  private rank(score: (coin: IndexedCoin) => number | null, limit: number): CoinSummary[] {
    return this.coins
      .map((coin) => ({ coin, points: score(coin) }))
      .filter(({ points }) => points !== null)
      .sort((a, b) => a.points! - b.points!)
      .slice(0, limit)
      .map(({ coin }) => toSummary(coin));
  }
}

function indexCoin(coin: CoinSummary): IndexedCoin {
  const texts = [coin.symbol, coin.name, ...(ALIASES[coin.id] ?? [])];
  return { ...coin, words: texts.map(normalize), latin: texts.map(toLatin), sounds: texts.slice(1).map(soundOf) };
}

function scoreOf({ words, latin: latinWords }: IndexedCoin, word: string, latin: string): number | null {
  if (words.includes(word)) return 1;
  if (words.some((other) => other.startsWith(word))) return 2;
  if (latin && latinWords.includes(latin)) return 3;
  if (latin && latinWords.some((other) => other.startsWith(latin))) return 4;
  if (words.some((other) => other.includes(word))) return 5;
  return null;
}

/** Without what players may write differently: case, spaces, and invisible joiners. */
function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[\s​-‏]/g, '');
}

function toSummary({ id, symbol, name, rank }: CoinSummary): CoinSummary {
  return { id, symbol, name, rank };
}
