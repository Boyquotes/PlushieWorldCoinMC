import { RANGES, type NumberSetting, type SettingValues, type Shadows } from '../settings/Settings.ts';

/** How a number of the settings is named and shown. */
export interface Slider {
  setting: NumberSetting;
  label: string;
  show: (value: number) => string;
}

const percent = (value: number) => `${value} %`;

export const AUDIO: readonly Slider[] = [
  { setting: 'masterVolume', label: 'All sounds', show: percent },
  { setting: 'stepVolume', label: 'Steps and jumps', show: percent },
  { setting: 'coinVolume', label: 'Coins', show: percent },
  { setting: 'musicVolume', label: 'Victory tune', show: percent },
];
export const VIEW_DISTANCE: Slider = { setting: 'viewDistance', label: 'View distance', show: (value) => `${value} m` };
export const VIDEO: readonly Slider[] = [
  { setting: 'sharpness', label: 'Sharpness', show: percent },
  { setting: 'fieldOfView', label: 'Field of view', show: (value) => `${value}°` },
  VIEW_DISTANCE,
];
export const LOOK: Slider = { setting: 'lookSpeed', label: 'Look speed', show: percent };
export const SHADOW_NAMES: Readonly<Record<Shadows, string>> = { off: 'Off', low: 'Low', high: 'High' };

/** A bit more (1) or less (-1) of a setting: about a tenth of its range. */
export function nudge(values: Readonly<SettingValues>, setting: NumberSetting, direction: 1 | -1): Partial<SettingValues> {
  const { min, max, step } = RANGES[setting];
  const change = Math.max(step, Math.round((max - min) / 10 / step) * step);
  return { [setting]: Math.min(max, Math.max(min, values[setting] + direction * change)) };
}
