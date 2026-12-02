import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';
import { EMPTY_TEXT, ERASE, KEYS, KioskSearch, NO_RESULT, type KioskEvents } from './KioskSearch.ts';

/** The kiosk's screen: a keyboard to click (the real one works too), and the cryptos found. */
export class KioskPanel {
  private readonly root = byId('kiosk');
  private readonly openButton = byId<HTMLButtonElement>('hud-kiosk');
  private readonly typed = byId('kiosk-typed');
  private readonly results = byId('kiosk-results');
  private readonly removeButton = byId<HTMLButtonElement>('kiosk-remove');
  private readonly events: KioskEvents;
  private search = new KioskSearch();

  constructor(events: KioskEvents) {
    this.events = events;
    const keys = KEYS.map((label) => createButton(label, () => this.press(label)));
    byId('kiosk-keys').append(...keys);
    const closeButton = byId<HTMLButtonElement>('kiosk-close');
    labelHudButton(closeButton, 'Close', '(Esc)');
    closeButton.addEventListener('click', () => this.close());
    this.removeButton.addEventListener('click', () => {
      this.close();
      this.events.onRemove();
    });
    labelHudButton(this.openButton, '⌨ Find a crypto', '(Enter)');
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
    this.search = new KioskSearch();
    this.show();
    this.events.onOpen();
  }

  close() {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.events.onClose();
  }

  private choose(symbol: string) {
    this.close();
    this.events.onChoose(symbol);
  }

  private onKeyDown(event: KeyboardEvent) {
    if (!this.isOpen || event.ctrlKey || event.metaKey || event.altKey) return;
    event.stopPropagation();
    if (event.key === 'Tab') return;
    event.preventDefault();
    if (event.key === 'Escape') this.close();
    else if (event.key === 'Backspace') this.press(ERASE);
    else if (event.key === 'Enter' && !event.repeat) this.pressEnter();
    else if (KEYS.includes(event.key.toUpperCase())) this.press(event.key.toUpperCase());
  }

  /** The button reached with Tab, or else the first crypto found. */
  private pressEnter() {
    const { activeElement } = document;
    if (activeElement instanceof HTMLButtonElement && this.root.contains(activeElement)) activeElement.click();
    else this.results.querySelector('button')?.click();
  }

  private press(key: string) {
    this.search.press(key);
    this.show();
  }

  private show() {
    this.typed.textContent = this.search.text || EMPTY_TEXT;
    const buttons = this.search.results.map(({ symbol, name }) =>
      createButton(`${symbol} · ${name}`, () => this.choose(symbol))
    );
    if (buttons.length) this.results.replaceChildren(...buttons);
    else this.results.replaceChildren(NO_RESULT);
  }
}

function createButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (label === ERASE) button.setAttribute('aria-label', 'Erase');
  button.addEventListener('click', () => {
    // Enter must choose the first crypto found, not press this button again.
    button.blur();
    onClick();
  });
  return button;
}
