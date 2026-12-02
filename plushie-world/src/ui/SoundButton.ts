import type { Sounds } from '../audio/Sounds.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { byId } from './dom.ts';

/** By its letter, wherever the keyboard has it. */
const MUTE_KEY = 'm';

/** Turns the sound off and on again, with a button or a key; the choice is kept for the next time. */
export class SoundButton {
  private readonly sounds: Sounds;
  private readonly hud = byId('hud');
  private readonly button = byId<HTMLButtonElement>('hud-sound');
  private muted = loadPreference('muted') === 'yes';

  constructor(sounds: Sounds) {
    this.sounds = sounds;
    this.apply();
    this.button.addEventListener('click', () => {
      // Space must jump again, not press the button.
      this.button.blur();
      this.toggle();
    });
    window.addEventListener('keydown', (event) => {
      const alone = !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
      // In the menu, the letter is for the player's name.
      if (event.key.toLowerCase() === MUTE_KEY && alone && !this.hud.hidden) this.toggle();
    });
  }

  private toggle() {
    this.muted = !this.muted;
    savePreference('muted', this.muted ? 'yes' : 'no');
    this.apply();
  }

  private apply() {
    this.sounds.setMuted(this.muted);
    this.button.textContent = this.muted ? '🔇 Sound off (M)' : '🔊 Sound on (M)';
    this.button.setAttribute('aria-pressed', String(this.muted));
  }
}
