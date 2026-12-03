/** Below this, only the digits that count are shown. */
const SMALL_USD = 0.01;

/** Whole dollars for large prices, more digits for small ones. */
export function formatUsd(usd: number): string {
  if (usd < SMALL_USD) {
    return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 4 });
  }
  const digits = usd >= 1000 ? 0 : usd >= 1 ? 2 : 6;
  return usd.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Math.min(digits, 2),
    maximumFractionDigits: digits,
  });
}

/** With an arrow instead of its sign. */
export function formatChange(percent: number): string {
  return `${percent >= 0 ? '▲' : '▼'} ${Math.abs(percent).toFixed(2)}%`;
}

/** Short for millions and more: $1.92T. */
export function formatBigUsd(usd: number): string {
  const digits = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', ...digits });
}

/** The change of a figure that is itself in percent. */
export function formatPoints(points: number): string {
  return `${points >= 0 ? '▲' : '▼'} ${Math.abs(points).toFixed(2)} pts`;
}
