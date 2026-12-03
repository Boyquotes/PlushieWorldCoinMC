import type { Sounds } from '../audio/Sounds.ts';
import { language } from '../i18n/language.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const MUTE_KEY = 'm';

/** Turns the sound off and on again, with a button (in the game, or in the pause menu) or a key; the choice is kept for the next time. */
export class SoundButton {
  private readonly sounds: Sounds;
  private readonly button = byId<HTMLButtonElement>('hud-sound');
  private readonly pauseButton = byId<HTMLButtonElement>('pause-sound');
  private muted = loadPreference('muted') === 'yes';

  constructor(sounds: Sounds) {
    this.sounds = sounds;
    language.follow(() => this.apply());
    bindHudButton(this.button, MUTE_KEY, () => this.toggle());
    this.pauseButton.addEventListener('click', () => this.toggle());
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggle() {
    this.muted = !this.muted;
    savePreference('muted', this.muted ? 'yes' : 'no');
    this.apply();
  }

  private apply() {
    this.sounds.setMuted(this.muted);
    const label = soundLabel(this.muted);
    labelHudButton(this.button, label, '(M)', this.muted ? '🔇' : '🔊');
    this.pauseButton.textContent = label;
    this.button.setAttribute('aria-pressed', String(this.muted));
  }
}

export function soundLabel(muted: boolean): string {
  return muted ? `🔇 ${language.messages.soundOff}` : `🔊 ${language.messages.soundOn}`;
}
