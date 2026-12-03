// What plushie-api says in English, in the player's language. What is not known here stays as it is.
import type { Indicator } from '../market/indicators.ts';
import { fill } from './fill.ts';
import { language } from './language.ts';
import type { Messages } from './Messages.ts';

const LABELS: Readonly<Record<string, keyof Messages>> = {
  'extreme fear': 'extremeFear',
  fear: 'fear',
  neutral: 'neutral',
  greed: 'greed',
  'extreme greed': 'extremeGreed',
  'altcoin season': 'altSeason',
  'bitcoin season': 'btcSeason',
  'between the two seasons': 'betweenSeasons',
  website: 'website',
  whitepaper: 'whitepaper',
  explorer: 'explorer',
};
const NAMES: Readonly<Record<string, keyof Messages>> = {
  'btc-dominance': 'btcDominance',
  'altcoin-season': 'altSeason',
  'fear-and-greed': 'fearGreed',
  'open-interest': 'openInterest',
  'eth-dominance': 'ethDominance',
  'total-volume': 'totalVolume',
  stablecoins: 'stablecoins',
  altcoins: 'altcoins',
  cryptos: 'cryptos',
  exchanges: 'exchanges',
  'dex-tokens': 'dexTokens',
};
const PERIOD_UNITS: Readonly<Record<string, string>> = { h: 'hour', d: 'day', y: 'year' };

/** A state of the market, or a kind of link. */
export function labelText(label: string): string {
  const key = LABELS[label.toLowerCase()];
  return key ? language.messages[key] : label;
}

export function indicatorName({ id, name, volume24h }: Pick<Indicator, 'id' | 'name' | 'volume24h'>): string {
  const { messages } = language;
  if (id === 'total') return `${messages.marketCap} (TOTAL)`;
  if (id === 'derivatives') return `${messages.derivatives} · ${volumeText()}`;
  // Two figures: the volume says what it is beside its own.
  if (volume24h !== null) return `${id in NAMES ? messages[NAMES[id]] : name} · ${messages.marketCap}`;
  return id in NAMES ? messages[NAMES[id]] : name;
}

export function indicatorNote({ id, note }: Pick<Indicator, 'id' | 'note'>): string | null {
  if (note === null) return null;
  const { messages, locales } = language;
  const without = (...coins: string[]) => fill(messages.without, { coins: new Intl.ListFormat(locales).format(coins) });
  switch (id) {
    case 'total':
      return messages.allCryptos;
    case 'total2':
      return without('BTC');
    case 'total3':
      return without('BTC', 'ETH');
    case 'btc-dominance':
      return messages.btcPart;
    case 'open-interest': {
      const count = /\d+/.exec(note)?.[0];
      return count ? fill(messages.topExchanges, { count: Number(count).toLocaleString(locales) }) : note;
    }
    default:
      return labelText(note);
  }
}

/** What is traded over 24 hours. */
export function volumeText(): string {
  return `${language.messages.volume} ${periodText('24h')}`;
}

/** A length of time, short: 24h, 7d, 1y. */
export function periodText(period: string): string {
  const [, count, letter] = /^(\d+)([hdy])$/.exec(period) ?? [];
  if (!count) return period.toUpperCase();
  const options = { style: 'unit', unit: PERIOD_UNITS[letter], unitDisplay: 'narrow' } as const;
  return Number(count).toLocaleString(language.locales, options);
}
