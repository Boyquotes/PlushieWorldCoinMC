import { fill } from '../i18n/fill.ts';
import { language } from '../i18n/language.ts';
import { followCredits, type Credits } from '../market/credits.ts';
import { byId } from './dom.ts';

/** The CoinMarketCap credits left this month and when they start again, on the screen during a debug game. */
export class CreditMeter {
  private readonly element = byId('hud-credits');

  private credits: Credits | null = null;

  /** Only asked for from now on. */
  show() {
    this.element.hidden = false;
    language.follow(() => this.update());
    followCredits((credits) => {
      this.credits = credits;
      this.update();
    });
  }

  private update() {
    const { messages, locales } = language;
    const format = (count: number | undefined) => count?.toLocaleString(locales) ?? '…';
    const { left, perMonth, resetAt = null } = this.credits ?? {};
    const lines = [fill(messages.credits, { left: format(left), total: format(perMonth) })];
    if (resetAt !== null) lines.push(`↻ ${formatReset(resetAt)}`);
    this.element.textContent = lines.join('\n');
  }
}

/** In CoinMarketCap's time zone: elsewhere, midnight there may be another day. */
function formatReset(time: number): string {
  const options = { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' } as const;
  return `${new Date(time).toLocaleString(language.locales, options)} UTC`;
}
