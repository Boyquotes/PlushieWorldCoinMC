import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const FLY_KEY = 'f';

/** Turns flying on and off, with a button or a key, during a debug game. */
export class FlyButton {
  private readonly button = byId<HTMLButtonElement>('hud-fly');
  private flying = false;

  constructor(onChange: (flying: boolean) => void) {
    this.apply();
    bindHudButton(this.button, FLY_KEY, () => {
      this.flying = !this.flying;
      this.apply();
      onChange(this.flying);
    });
  }

  show() {
    this.button.hidden = false;
  }

  private apply() {
    if (this.flying) labelHudButton(this.button, 'Fly on', '(F) · Space: up · E: down');
    else labelHudButton(this.button, 'Fly off', '(F)');
    this.button.setAttribute('aria-pressed', String(this.flying));
  }
}
