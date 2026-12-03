// What the player chose, kept in this browser for the next time.

type Preference = 'name' | 'muted' | 'keyboard' | 'settings' | 'language';

const PREFIX = 'plushie-world.';

/** Empty if nothing was kept. */
export function loadPreference(preference: Preference): string {
  try {
    return localStorage.getItem(PREFIX + preference) ?? '';
  } catch {
    // The browser refuses to keep anything (private windows).
    return '';
  }
}

export function savePreference(preference: Preference, value: string) {
  try {
    localStorage.setItem(PREFIX + preference, value);
  } catch {
    // Then only this time.
  }
}
