import { language } from '../i18n/language.ts';
import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const FLY_KEY = 'g';

/** Turns flying on and off, with a button or a key, during a debug game. */
export class FlyButton {
  private readonly button = byId<HTMLButtonElement>('hud-fly');
  private readonly onChange: (flying: boolean) => void;
  private flying = false;

  constructor(onChange: (flying: boolean) => void) {
    language.follow(() => this.apply());
    this.onChange = onChange;
    bindHudButton(this.button, FLY_KEY, () => this.toggle());
  }

  show() {
    this.button.hidden = false;
  }

  /** Out of a debug game, nothing. */
  toggle() {
    if (this.button.hidden) return;
    this.flying = !this.flying;
    this.apply();
    this.onChange(this.flying);
  }

  private apply() {
    const { fly, space } = language.messages;
    if (this.flying) labelHudButton(this.button, `${fly} ✓`, `(G) · ${space} ▲ · E ▼`);
    else labelHudButton(this.button, fly, '(G)');
    this.button.setAttribute('aria-pressed', String(this.flying));
  }
}
