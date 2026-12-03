import { language } from '../i18n/language.ts';
import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';
import { KioskSearch, labelOf, type KioskEvents } from './KioskSearch.ts';
import { DIGITS, LAYOUTS } from './layouts.ts';
import { ERASE, MAX_LENGTH, SPACE } from './typing.ts';

/** The kiosk's screen: a keyboard to click (the real one works too), and the cryptos found. */
export class KioskPanel {
  private readonly root = byId('kiosk');
  private readonly openButton = byId<HTMLButtonElement>('hud-kiosk');
  private readonly typed = byId<HTMLInputElement>('kiosk-typed');
  private readonly results = byId('kiosk-results');
  private readonly keys = byId('kiosk-keys');
  private readonly layouts = byId<HTMLSelectElement>('kiosk-layout');
  private readonly removeButton = byId<HTMLButtonElement>('kiosk-remove');
  private readonly events: KioskEvents;
  private readonly search = new KioskSearch(() => this.onResults());
  /** Enter was pressed before the results came: the first of them is chosen then. */
  private choosesFirst = false;

  constructor(events: KioskEvents) {
    this.events = events;
    this.typed.maxLength = MAX_LENGTH;
    this.typed.addEventListener('input', () => this.setText(this.typed.value));
    this.layouts.append(...LAYOUTS.map(({ id, label }) => new Option(label, id)));
    this.layouts.addEventListener('change', () => {
      this.search.setLayout(this.layouts.value);
      this.showKeys();
      this.layouts.blur();
    });
    const closeButton = byId<HTMLButtonElement>('kiosk-close');
    language.follow(({ messages }) => {
      labelHudButton(closeButton, messages.close, '(Esc)');
      labelHudButton(this.openButton, `⌨ ${messages.findCrypto}`, '(Enter)');
    });
    closeButton.addEventListener('click', () => this.close());
    this.removeButton.addEventListener('click', () => {
      this.close();
      this.events.onRemove();
    });
    bindHudButton(this.openButton, 'enter', () => this.open());
    // Before all the game's other keys: they do nothing while the panel is open.
    window.addEventListener('keydown', (event) => this.onKeyDown(event), { capture: true });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Whether the player is near enough to open it. */
  setNear(near: boolean) {
    this.openButton.hidden = !near || this.isOpen;
  }

  /** Whether a box came, that can be removed. */
  setRemovable(removable: boolean) {
    this.removeButton.hidden = !removable;
  }

  open() {
    if (this.isOpen) return;
    this.root.hidden = false;
    this.openButton.hidden = true;
    this.layouts.value = this.search.layout.id;
    this.showKeys();
    this.type('');
    // No keyboard of the device comes with it (inputmode="none"): the kiosk has its own.
    this.typed.focus();
    this.events.onOpen();
  }

  close() {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.choosesFirst = false;
    this.typed.blur();
    this.events.onClose();
  }

  private choose(coinId: number) {
    this.close();
    this.events.onChoose(coinId);
  }

  private onKeyDown(event: KeyboardEvent) {
    if (!this.isOpen) return;
    event.stopPropagation();
    // Enter then chooses among the words an input method offers (Chinese, Japanese...).
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) this.pressEnter();
    } else if (event.key.length === 1 && document.activeElement !== this.layouts) {
      this.typed.focus();
    }
  }

  /** The button reached with Tab, or else the first crypto found. */
  private pressEnter() {
    const { activeElement } = document;
    if (activeElement instanceof HTMLButtonElement && this.root.contains(activeElement)) activeElement.click();
    else if (this.search.isSearching) this.choosesFirst = true;
    else this.chooseFirst();
  }

  private chooseFirst() {
    const [first] = this.search.results;
    if (first) this.choose(first.id);
  }

  private onResults() {
    const { choosesFirst } = this;
    this.choosesFirst = false;
    this.showResults();
    if (choosesFirst && this.isOpen) this.chooseFirst();
  }

  private press(key: string) {
    this.search.press(key);
    this.type(this.search.text);
  }

  /** From the kiosk's own keys. */
  private type(text: string) {
    this.typed.value = text;
    this.setText(text);
  }

  private setText(text: string) {
    this.choosesFirst = false;
    this.search.setText(text);
    this.showResults();
  }

  private showResults() {
    const { results, message, isSearching, text } = this.search;
    // The results before stay until the next ones come, except the boxes of the world.
    if (isSearching && this.results.querySelector('button') && text.length > 1) return;
    const buttons = isSearching ? [] : results.map((coin) => createButton(labelOf(coin), () => this.choose(coin.id)));
    if (buttons.length) this.results.replaceChildren(...buttons);
    else this.results.replaceChildren(message);
  }

  private showKeys() {
    const rows = [DIGITS, ...this.search.layout.rows, [SPACE, ERASE]];
    this.keys.replaceChildren(
      ...rows.map((keys) => {
        const row = document.createElement('div');
        row.append(...keys.map((key) => createButton(key, () => this.press(key))));
        return row;
      })
    );
  }
}

/** The keys whose sign does not say their name. */
const SPOKEN: Readonly<Record<string, 'erase' | 'space'>> = { [ERASE]: 'erase', [SPACE]: 'space' };

function createButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (label in SPOKEN) button.setAttribute('aria-label', language.messages[SPOKEN[label]]);
  // The text keeps the real keyboard.
  button.addEventListener('pointerdown', (event) => event.preventDefault());
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', onClick);
  return button;
}
