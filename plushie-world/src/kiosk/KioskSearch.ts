import { language } from '../i18n/language.ts';
import { findCoins, type CoinSummary } from '../market/coins.ts';
import { followReserve } from '../market/credits.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { PRICE_BOXES } from '../world/layout.ts';
import { layoutById, type KeyboardLayout } from './layouts.ts';
import { searchBoxes } from './search.ts';
import { typeKey } from './typing.ts';

/** Not at each key: once the player stops for a moment. */
const DELAY_MS = 200;

export interface KioskEvents {
  /** The keyboard opened: the keys are its own. */
  onOpen: () => void;
  onClose: () => void;
  /** A crypto was chosen: its CoinMarketCap id. */
  onChoose: (coinId: number) => void;
  /** The box that came is to go. */
  onRemove: () => void;
}

/** What is typed at the kiosk, with which keyboard, and the cryptos found among all of CoinMarketCap's. */
export class KioskSearch {
  text = '';
  results: readonly CoinSummary[] = [];
  /** The results are not yet those of the text. */
  isSearching = false;
  layout: KeyboardLayout = layoutById(loadPreference('keyboard'));

  private readonly onResults: () => void;
  private timer = 0;
  /** Few credits are left this month: only the boxes of the world can be found. */
  private inReserve = false;

  constructor(onResults: () => void) {
    this.onResults = onResults;
    this.clear();
    followReserve((inReserve) => (this.inReserve = inReserve));
  }

  /** Back to nothing typed: the boxes of the world. */
  clear() {
    this.setText('');
  }

  press(key: string) {
    this.setText(typeKey(this.text, key));
  }

  setText(text: string) {
    this.text = text;
    clearTimeout(this.timer);
    this.isSearching = text.trim() !== '';
    if (this.isSearching) this.timer = window.setTimeout(() => void this.search(), DELAY_MS);
    else this.results = toSummaries('');
  }

  setLayout(id: string) {
    this.layout = layoutById(id);
    savePreference('keyboard', this.layout.id);
  }

  /** What to say when there is nothing to choose. */
  get message(): string {
    const { messages } = language;
    return this.isSearching ? messages.loading : this.inReserve ? messages.searchPaused : messages.notFound;
  }

  private async search() {
    const { text } = this;
    // plushie-api would refuse the others.
    const found = this.inReserve ? null : await findCoins(text);
    // Something else was typed meanwhile.
    if (text !== this.text) return;
    this.isSearching = false;
    // Without the API, at least the boxes of the world.
    this.results = found ?? toSummaries(text);
    this.onResults();
  }
}

function toSummaries(text: string): CoinSummary[] {
  return searchBoxes(text, PRICE_BOXES).map(({ id, symbol, name }) => ({ id, symbol, name, rank: null }));
}

/** On a result's button. */
export function labelOf({ symbol, name, rank }: CoinSummary): string {
  return `${symbol} · ${name}${rank === null ? '' : ` · #${rank}`}`;
}
