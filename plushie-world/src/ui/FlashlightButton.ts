import { language } from '../i18n/language.ts';
import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const FLASHLIGHT_KEY = 'f';

/** Turns the plushie's flashlight off and on at night, with a button or F. */
export class FlashlightButton {
  private readonly button = byId<HTMLButtonElement>('hud-flashlight');
  private readonly onChange: (lit: boolean) => void;
  private night = false;
  private on = true;

  constructor(onChange: (lit: boolean) => void) {
    this.onChange = onChange;
    language.follow(() => this.label());
    bindHudButton(this.button, FLASHLIGHT_KEY, () => this.toggle());
  }

  get isLit(): boolean {
    return this.night && this.on;
  }

  /** Whether the player wants their flashlight on whenever it is night. */
  get isEnabled(): boolean {
    return this.on;
  }

  setNight(night: boolean) {
    const enteringNight = night && !this.night;
    this.night = night;
    if (enteringNight) this.on = true;
    this.button.hidden = !night;
    this.apply();
  }

  toggle() {
    if (!this.night) return;
    this.on = !this.on;
    this.apply();
  }

  private apply() {
    this.label();
    this.onChange(this.isLit);
  }

  private label() {
    labelHudButton(this.button, flashlightLabel(this.on), '(F)', '🔦');
    this.button.setAttribute('aria-pressed', String(this.on));
  }
}

export function flashlightLabel(on: boolean): string {
  const { flashlight } = language.messages;
  return on ? `🔦 ${flashlight} ✓` : `🔦 ${flashlight}`;
}
