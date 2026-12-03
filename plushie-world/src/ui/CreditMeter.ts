import { followCredits, type Credits } from '../market/credits.ts';
import { byId } from './dom.ts';

/** The CoinMarketCap credits left this month and when they start again, on the screen during a debug game. */
export class CreditMeter {
  private readonly element = byId('hud-credits');

  /** Only asked for from now on. */
  show() {
    this.element.hidden = false;
    this.element.textContent = 'Credits: …';
    followCredits((credits) => this.update(credits));
  }

  private update({ left, perMonth, resetAt }: Credits) {
    const format = (count: number) => count.toLocaleString('en-US');
    const lines = [`Credits: ${format(left)} of ${format(perMonth)} left this month`];
    if (resetAt !== null) lines.push(`Reset: ${formatReset(resetAt)}`);
    this.element.textContent = lines.join('\n');
  }
}

/** In CoinMarketCap's time zone: elsewhere, midnight there may be another day. */
function formatReset(time: number): string {
  const options = { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' } as const;
  return `${new Date(time).toLocaleString('en-GB', options)} UTC`;
}
