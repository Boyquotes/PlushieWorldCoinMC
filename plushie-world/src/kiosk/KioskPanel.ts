import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';
import { PRICE_BOXES } from '../world/layout.ts';
import { searchBoxes } from './search.ts';

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const ERASE = '⌫';
const MAX_LENGTH = 12;

export interface KioskEvents {
  /** The panel opened: the keys are its own. */
  onOpen: () => void;
  onClose: () => void;
  /** A crypto was chosen. */
  onChoose: (symbol: string) => void;
  /** The box that came is to go. */
  onRemove: () => void;
}

/** The kiosk's screen: a keyboard to click (the real one works too), and the cryptos found. */
export class KioskPanel {
  private readonly root = byId('kiosk');
  private readonly openButton = byId<HTMLButtonElement>('hud-kiosk');
  private readonly typed = byId('kiosk-typed');
  private readonly results = byId('kiosk-results');
  private readonly removeButton = byId<HTMLButtonElement>('kiosk-remove');
  private readonly events: KioskEvents;
  private text = '';

  constructor(events: KioskEvents) {
    this.events = events;
    const keys = [...LETTERS, ERASE].map((label) => createButton(label, () => this.press(label)));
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
    this.setText('');
    this.events.onOpen();
  }

  private close() {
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
    else if (LETTERS.includes(event.key.toUpperCase())) this.press(event.key.toUpperCase());
  }

  /** The button reached with Tab, or else the first crypto found. */
  private pressEnter() {
    const { activeElement } = document;
    if (activeElement instanceof HTMLButtonElement && this.root.contains(activeElement)) activeElement.click();
    else this.results.querySelector('button')?.click();
  }

  private press(key: string) {
    this.setText(key === ERASE ? this.text.slice(0, -1) : (this.text + key).slice(0, MAX_LENGTH));
  }

  private setText(text: string) {
    this.text = text;
    this.typed.textContent = text || 'Type a name or a symbol';
    const buttons = searchBoxes(text, PRICE_BOXES).map(({ symbol, name }) =>
      createButton(`${symbol} · ${name}`, () => this.choose(symbol))
    );
    if (buttons.length) this.results.replaceChildren(...buttons);
    else this.results.replaceChildren('No box with this name');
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
