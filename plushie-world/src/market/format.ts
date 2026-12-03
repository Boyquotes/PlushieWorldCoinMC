import { language } from '../i18n/language.ts';

/** Below this, only the digits that count are shown. */
const SMALL_USD = 0.01;
const TWO_DIGITS = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

/** Whole dollars for large prices, more digits for small ones. */
export function formatUsd(usd: number): string {
  if (usd < SMALL_USD) {
    return usd.toLocaleString(language.locales, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumSignificantDigits: 4 });
  }
  const digits = usd >= 1000 ? 0 : usd >= 1 ? 2 : 6;
  return usd.toLocaleString(language.locales, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Math.min(digits, 2),
    maximumFractionDigits: digits,
  });
}

/** With an arrow instead of its sign. */
export function formatChange(percent: number): string {
  return `${percent >= 0 ? '▲' : '▼'} ${formatPercent(Math.abs(percent))}`;
}

/** Short for millions and more: $1.92T. */
export function formatBigUsd(usd: number): string {
  return usd.toLocaleString(language.locales, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', notation: 'compact', ...TWO_DIGITS });
}

/** The change of a figure that is itself in percent. */
export function formatPoints(points: number): string {
  return `${points >= 0 ? '▲' : '▼'} ${Math.abs(points).toLocaleString(language.locales, TWO_DIGITS)} pts`;
}

/** A value already in percent. */
export function formatPercent(percent: number): string {
  return (percent / 100).toLocaleString(language.locales, { style: 'percent', ...TWO_DIGITS });
}

/** Without decimals. */
export function formatWholePercent(percent: number): string {
  return (percent / 100).toLocaleString(language.locales, { style: 'percent', maximumFractionDigits: 0 });
}
