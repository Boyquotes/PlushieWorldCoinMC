import { RANGES, SHADOWS, DEFAULT_SETTINGS, type NumberSetting, type Settings, type SettingValues, type Shadows } from '../settings/Settings.ts';
import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';
import { IS_TOUCH } from '../ui/touch.ts';
import { CONTROL_GROUPS } from './controls.ts';

const PAUSE_KEY = 'escape';
/** The same press of Esc that opened the menu must not close it. */
const OPENING_MS = 250;

const percent = (value: number) => `${value} %`;

interface Slider {
  setting: NumberSetting;
  label: string;
  show: (value: number) => string;
}

const AUDIO: readonly Slider[] = [
  { setting: 'masterVolume', label: 'All sounds', show: percent },
  { setting: 'stepVolume', label: 'Steps and jumps', show: percent },
  { setting: 'coinVolume', label: 'Coins', show: percent },
  { setting: 'musicVolume', label: 'Victory tune', show: percent },
];
const VIDEO: readonly Slider[] = [
  { setting: 'sharpness', label: 'Sharpness', show: percent },
  { setting: 'fieldOfView', label: 'Field of view', show: (value) => `${value}°` },
  { setting: 'viewDistance', label: 'View distance', show: (value) => `${value} m` },
];
const LOOK: Slider = { setting: 'lookSpeed', label: 'Look speed', show: percent };
const SHADOW_NAMES: Readonly<Record<Shadows, string>> = { off: 'Off', low: 'Low', high: 'High' };

export interface PauseEvents {
  onOpen: () => void;
  onClose: () => void;
  onLeave: () => void;
}

/** The menu of Esc: back to the game, day or night, the sound, the picture, and what each key does. */
export class PauseMenu {
  private readonly root = byId('pause');
  private readonly button = byId<HTMLButtonElement>('hud-pause');
  private readonly nightButton = byId<HTMLButtonElement>('pause-night');
  private readonly settings: Settings;
  private readonly events: PauseEvents;
  private openedAt = 0;

  constructor(settings: Settings, events: PauseEvents) {
    this.settings = settings;
    this.events = events;
    this.fillTabs();
    byId('pause-resume').addEventListener('click', () => this.close());
    byId('pause-leave').addEventListener('click', () => events.onLeave());
    this.nightButton.addEventListener('click', () => settings.change({ night: !settings.values.night }));
    settings.follow(({ night }) => (this.nightButton.textContent = night ? '☀️ Switch to day' : '🌙 Switch to night'));
    labelHudButton(this.button, '☰ Menu', '(Esc)');
    bindHudButton(this.button, PAUSE_KEY, () => this.open());
    // Before all the game's other keys: they do nothing while the menu is open.
    window.addEventListener('keydown', (event) => this.onKeyDown(event), { capture: true });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open() {
    if (this.isOpen) return;
    this.root.hidden = false;
    this.openedAt = performance.now();
    this.events.onOpen();
  }

  close() {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.events.onClose();
  }

  private onKeyDown(event: KeyboardEvent) {
    if (!this.isOpen) return;
    event.stopPropagation();
    if (event.key === 'Escape' && performance.now() - this.openedAt > OPENING_MS) this.close();
  }

  private fillTabs() {
    const audio = [...AUDIO.map((slider) => this.createSlider(slider)), this.createReset(AUDIO)];
    const video = [
      this.createShadows(),
      ...VIDEO.map((slider) => this.createSlider(slider)),
      this.createShowFps(),
      this.createReset(VIDEO, { shadows: DEFAULT_SETTINGS.shadows, showFps: DEFAULT_SETTINGS.showFps }),
    ];
    byId('pause-audio').append(...audio);
    byId('pause-video').append(...video);
    byId('pause-controls').append(this.createSlider(LOOK), ...this.createControls());
    const tabs = [...this.root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
    const show = (shown: HTMLButtonElement) => {
      for (const tab of tabs) {
        tab.setAttribute('aria-pressed', String(tab === shown));
        byId(`pause-${tab.dataset.tab}`).hidden = tab !== shown;
      }
    };
    for (const tab of tabs) tab.addEventListener('click', () => show(tab));
    show(tabs[0]);
  }

  private createSlider({ setting, label, show }: Slider): HTMLElement {
    const input = document.createElement('input');
    input.type = 'range';
    const { min, max, step } = RANGES[setting];
    Object.assign(input, { min: String(min), max: String(max), step: String(step) });
    input.setAttribute('aria-label', label);
    const value = document.createElement('output');
    input.addEventListener('input', () => this.settings.change({ [setting]: input.valueAsNumber }));
    this.settings.follow((values) => {
      input.value = String(values[setting]);
      value.textContent = show(values[setting]);
    });
    return createRow(label, input, value);
  }

  private createShadows(): HTMLElement {
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Shadows');
    select.append(...SHADOWS.map((shadows) => new Option(SHADOW_NAMES[shadows], shadows)));
    select.addEventListener('change', () => this.settings.change({ shadows: select.value as Shadows }));
    this.settings.follow(({ shadows }) => (select.value = shadows));
    return createRow('Shadows', select);
  }

  private createShowFps(): HTMLElement {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.setAttribute('aria-label', 'Show FPS');
    box.addEventListener('change', () => this.settings.change({ showFps: box.checked }));
    this.settings.follow(({ showFps }) => (box.checked = showFps));
    return createRow('Show FPS', box);
  }

  /** Back to the usual values. */
  private createReset(sliders: readonly Slider[], others: Partial<SettingValues> = {}): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Reset';
    button.addEventListener('click', () => {
      const usual = sliders.map(({ setting }) => [setting, DEFAULT_SETTINGS[setting]]);
      this.settings.change({ ...Object.fromEntries(usual), ...others });
    });
    return button;
  }

  /** The player's own device first. */
  private createControls(): HTMLElement[] {
    const [keyboard, touch, vr] = CONTROL_GROUPS;
    const groups = IS_TOUCH ? [touch, keyboard, vr] : [keyboard, touch, vr];
    return groups.map(({ title, controls }) => {
      const table = document.createElement('table');
      table.createCaption().textContent = title;
      for (const [input, action] of controls) {
        const row = table.insertRow();
        row.insertCell().textContent = input;
        row.insertCell().textContent = action;
      }
      return table;
    });
  }
}

function createRow(label: string, ...inputs: HTMLElement[]): HTMLElement {
  const row = document.createElement('label');
  row.className = 'pause-row';
  const text = document.createElement('span');
  text.textContent = label;
  row.append(text, ...inputs);
  return row;
}
