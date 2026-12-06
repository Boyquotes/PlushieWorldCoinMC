import { loadPreference, savePreference } from '../preferences.ts';
import { IS_TOUCH } from '../ui/touch.ts';

export const SHADOWS = ['off', 'low', 'high'] as const;
export type Shadows = (typeof SHADOWS)[number];

/** What the player sets in the pause menu. Volumes, sharpness, and look speed are percents. */
export interface SettingValues {
  night: boolean;
  masterVolume: number;
  stepVolume: number;
  coinVolume: number;
  musicVolume: number;
  sharpness: number;
  shadows: Shadows;
  /** Degrees, from the top of the screen to its bottom. */
  fieldOfView: number;
  /** Meters. */
  viewDistance: number;
  lookSpeed: number;
  showFps: boolean;
}

export type NumberSetting = {
  [Key in keyof SettingValues]: SettingValues[Key] extends number ? Key : never;
}[keyof SettingValues];

/** The least and the most of each number, and how far apart its values are. */
export const RANGES: Readonly<Record<NumberSetting, { min: number; max: number; step: number }>> = {
  masterVolume: { min: 0, max: 100, step: 5 },
  stepVolume: { min: 0, max: 100, step: 5 },
  coinVolume: { min: 0, max: 100, step: 5 },
  musicVolume: { min: 0, max: 100, step: 5 },
  sharpness: { min: 40, max: 100, step: 5 },
  fieldOfView: { min: 45, max: 90, step: 1 },
  viewDistance: { min: 40, max: 240, step: 5 },
  lookSpeed: { min: 25, max: 300, step: 5 },
};

export const DEFAULT_SETTINGS: Readonly<SettingValues> = {
  night: false,
  masterVolume: 100,
  stepVolume: 100,
  coinVolume: 100,
  musicVolume: 100,
  sharpness: 100,
  shadows: IS_TOUCH ? 'low' : 'high',
  fieldOfView: 60,
  viewDistance: 150,
  lookSpeed: 100,
  showFps: false,
};

/** The player's settings, kept in this browser for the next time. */
export class Settings {
  private current: SettingValues = parseSettings(loadPreference('settings'));
  private readonly listeners: ((values: Readonly<SettingValues>) => void)[] = [];

  get values(): Readonly<SettingValues> {
    return this.current;
  }

  /** `listener` is called now, then at each change. */
  follow(listener: (values: Readonly<SettingValues>) => void) {
    this.listeners.push(listener);
    listener(this.current);
  }

  change(values: Partial<SettingValues>) {
    this.current = { ...this.current, ...values };
    savePreference('settings', JSON.stringify(this.current));
    for (const listener of this.listeners) listener(this.current);
  }
}

/** The settings kept; those that are missing or wrong are the usual ones. */
export function parseSettings(text: string): SettingValues {
  const settings = { ...DEFAULT_SETTINGS };
  const kept = parseObject(text);
  for (const key of ['night', 'showFps'] as const) if (typeof kept[key] === 'boolean') settings[key] = kept[key];
  for (const key of Object.keys(RANGES) as NumberSetting[]) {
    const { min, max } = RANGES[key];
    const value = kept[key];
    if (typeof value === 'number' && value >= min && value <= max) settings[key] = value;
  }
  if (SHADOWS.includes(kept.shadows as Shadows)) settings.shadows = kept.shadows as Shadows;
  return settings;
}

function parseObject(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
