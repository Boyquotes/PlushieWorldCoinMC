import { language } from '../i18n/language.ts';
import type { Messages } from '../i18n/Messages.ts';
import { RANGES, type NumberSetting, type SettingValues } from '../settings/Settings.ts';

/** How a number of the settings is named and shown. */
export interface Slider {
  setting: NumberSetting;
  label: keyof Messages;
  show: (value: number) => string;
}

const percent = (value: number) => (value / 100).toLocaleString(language.locales, { style: 'percent' });
const meters = (value: number) => value.toLocaleString(language.locales, { style: 'unit', unit: 'meter' });

export const AUDIO: readonly Slider[] = [
  { setting: 'masterVolume', label: 'allSounds', show: percent },
  { setting: 'stepVolume', label: 'steps', show: percent },
  { setting: 'coinVolume', label: 'coins', show: percent },
  { setting: 'musicVolume', label: 'tune', show: percent },
];
export const VIEW_DISTANCE: Slider = { setting: 'viewDistance', label: 'viewDistance', show: meters };
export const VIDEO: readonly Slider[] = [
  { setting: 'sharpness', label: 'sharpness', show: percent },
  { setting: 'fieldOfView', label: 'fieldOfView', show: (value) => `${value.toLocaleString(language.locales)}°` },
  VIEW_DISTANCE,
];
export const LOOK: Slider = { setting: 'lookSpeed', label: 'lookSpeed', show: percent };

/** A bit more (1) or less (-1) of a setting: about a tenth of its range. */
export function nudge(values: Readonly<SettingValues>, setting: NumberSetting, direction: 1 | -1): Partial<SettingValues> {
  const { min, max, step } = RANGES[setting];
  const change = Math.max(step, Math.round((max - min) / 10 / step) * step);
  return { [setting]: Math.min(max, Math.max(min, values[setting] + direction * change)) };
}
