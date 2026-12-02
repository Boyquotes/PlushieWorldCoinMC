import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const FLY_KEY = 'f';

/** Turns flying on and off, with a button or a key, during a debug game. */
export class FlyButton {
  private readonly button = byId<HTMLButtonElement>('hud-fly');
  private readonly onChange: (flying: boolean) => void;
  private flying = false;

  constructor(onChange: (flying: boolean) => void) {
    this.apply();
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
    if (this.flying) labelHudButton(this.button, 'Fly on', '(F) · Space: up · E: down');
    else labelHudButton(this.button, 'Fly off', '(F)');
    this.button.setAttribute('aria-pressed', String(this.flying));
  }
}
