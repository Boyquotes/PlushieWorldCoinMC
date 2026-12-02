import type { Sounds } from '../audio/Sounds.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const MUTE_KEY = 'm';

/** Turns the sound off and on again, with a button or a key; the choice is kept for the next time. */
export class SoundButton {
  private readonly sounds: Sounds;
  private readonly button = byId<HTMLButtonElement>('hud-sound');
  private muted = loadPreference('muted') === 'yes';

  constructor(sounds: Sounds) {
    this.sounds = sounds;
    this.apply();
    bindHudButton(this.button, MUTE_KEY, () => this.toggle());
  }

  private toggle() {
    this.muted = !this.muted;
    savePreference('muted', this.muted ? 'yes' : 'no');
    this.apply();
  }

  private apply() {
    this.sounds.setMuted(this.muted);
    labelHudButton(this.button, this.muted ? '🔇 Sound off' : '🔊 Sound on', '(M)');
    this.button.setAttribute('aria-pressed', String(this.muted));
  }
}
