import { language } from '../i18n/language.ts';
import type { Messages } from '../i18n/Messages.ts';
import { fillLanguageSelect, say } from '../i18n/page.ts';
import { DEFAULT_SETTINGS, RANGES, SHADOWS, type Settings, type SettingValues, type Shadows } from '../settings/Settings.ts';
import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';
import { createPlayIcon } from '../ui/playIcon.ts';
import { IS_TOUCH } from '../ui/touch.ts';
import { controlGroups } from './controls.ts';
import { AUDIO, LOOK, VIDEO, type Slider } from './sliders.ts';

const PAUSE_KEY = 'escape';
/** The same press of Esc that opened the menu must not close it. */
const OPENING_MS = 250;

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
    const resume = byId('pause-resume');
    resume.prepend(createPlayIcon());
    fillLanguageSelect(byId<HTMLSelectElement>('pause-language'));
    resume.addEventListener('click', () => this.close());
    byId('pause-leave').addEventListener('click', () => events.onLeave());
    this.nightButton.addEventListener('click', () => settings.change({ night: !settings.values.night }));
    say(this.nightButton, (messages) => this.nightLabel(messages));
    settings.follow(() => (this.nightButton.textContent = this.nightLabel(language.messages)));
    language.follow(({ messages }) => labelHudButton(this.button, `☰ ${messages.menu}`, '(Esc)', '☰'));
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

  private nightLabel({ toDay, toNight }: Messages): string {
    return this.settings.values.night ? `☀️ ${toDay}` : `🌙 ${toNight}`;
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
    const controls = document.createElement('div');
    language.follow(({ messages }) => controls.replaceChildren(...this.createControls(messages)));
    byId('pause-controls').append(this.createSlider(LOOK), controls);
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
    const value = document.createElement('output');
    input.addEventListener('input', () => this.settings.change({ [setting]: input.valueAsNumber }));
    const showValue = (values: Readonly<SettingValues>) => {
      input.value = String(values[setting]);
      value.textContent = show(values[setting]);
    };
    this.settings.follow(showValue);
    language.follow(() => showValue(this.settings.values));
    return createRow(label, input, value);
  }

  private createShadows(): HTMLElement {
    const select = document.createElement('select');
    for (const shadows of SHADOWS) {
      const option = new Option('', shadows);
      say(option, (messages) => messages[shadows]);
      select.append(option);
    }
    select.addEventListener('change', () => this.settings.change({ shadows: select.value as Shadows }));
    this.settings.follow(({ shadows }) => (select.value = shadows));
    return createRow('shadows', select);
  }

  private createShowFps(): HTMLElement {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.addEventListener('change', () => this.settings.change({ showFps: box.checked }));
    this.settings.follow(({ showFps }) => (box.checked = showFps));
    return createRow('showFps', box);
  }

  /** Back to the usual values. */
  private createReset(sliders: readonly Slider[], others: Partial<SettingValues> = {}): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    say(button, ({ reset }) => reset);
    button.addEventListener('click', () => {
      const usual = sliders.map(({ setting }) => [setting, DEFAULT_SETTINGS[setting]]);
      this.settings.change({ ...Object.fromEntries(usual), ...others });
    });
    return button;
  }

  /** The player's own device first. */
  private createControls(messages: Messages): HTMLElement[] {
    const [keyboard, touch, vr] = controlGroups(messages);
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

function createRow(label: keyof Messages, ...inputs: HTMLElement[]): HTMLElement {
  const row = document.createElement('label');
  row.className = 'pause-row';
  const text = document.createElement('span');
  say(text, (messages) => messages[label]);
  row.append(text, ...inputs);
  return row;
}
