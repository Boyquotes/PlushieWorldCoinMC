import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { vrControls } from '../pause/controls.ts';
import { AUDIO, VIEW_DISTANCE, nudge, type Slider } from '../pause/sliders.ts';
import { SHADOWS, type Settings } from '../settings/Settings.ts';
import { drawPlayIcon } from '../ui/playIcon.ts';
import { flashlightLabel } from '../ui/FlashlightButton.ts';
import { soundLabel } from '../ui/SoundButton.ts';
import { ButtonBoard, GREEN, NAVY, type BoardButton } from './ButtonBoard.ts';

export interface VrMenuEvents {
  onOpen: () => void;
  onClose: () => void;
  isMuted: () => boolean;
  onMute: () => void;
  isFlashlightOn: () => boolean;
  onFlashlight: () => void;
  onCenter: () => void;
  isFirstPerson: () => boolean;
  onChangeView: () => void;
  onLeaveVr: () => void;
  onLeaveGame: () => void;
}

type Page = 'menu' | 'audio' | 'video' | 'controls';

const LAST_ROW = 9;
/** A setting's row: its name, less, its value, more. */
const COLUMNS = 8;

/** The pause menu in the headset. */
export class VrMenu extends ButtonBoard {
  private readonly settings: Settings;
  private readonly events: VrMenuEvents;
  private page: Page = 'menu';

  constructor(rig: THREE.Object3D, settings: Settings, events: VrMenuEvents) {
    super(rig);
    this.settings = settings;
    this.events = events;
    settings.follow(() => this.refresh());
  }

  protected onOpen() {
    this.page = 'menu';
    this.events.onOpen();
  }

  protected onClose() {
    this.events.onClose();
  }

  protected title(): string {
    return language.messages[this.page];
  }

  protected createButtons(): BoardButton[] {
    if (this.page === 'menu') return this.mainButtons();
    const back = this.button(language.messages.back, [0, 1, LAST_ROW], () => (this.page = 'menu'), NAVY);
    return [...this.pageButtons(this.page), back];
  }

  private pageButtons(page: Exclude<Page, 'menu'>): BoardButton[] {
    if (page === 'audio') return AUDIO.flatMap((slider, index) => this.sliderButtons(slider, 1 + index));
    if (page === 'video') return [...this.sliderButtons(VIEW_DISTANCE, 1), ...this.shadowButtons(2)];
    return vrControls(language.messages).flatMap(([input, action], index) => [
      this.button(input, [0, 5, 1 + index, 2]),
      this.button(action, [2, 5, 1 + index, 3]),
    ]);
  }

  private mainButtons(): BoardButton[] {
    const { events, settings } = this;
    const { messages } = language;
    const { night } = settings.values;
    const closeThen = (action: () => void) => () => {
      this.close();
      action();
    };
    const rows: [label: string, press: () => void][][] = [
      [
        [night ? `☀️ ${messages.toDay}` : `🌙 ${messages.toNight}`, () => settings.change({ night: !night })],
        ...(night ? ([[flashlightLabel(events.isFlashlightOn()), events.onFlashlight]] as [string, () => void][]) : []),
        [soundLabel(events.isMuted()), events.onMute],
      ],
      [
        [messages.audio, () => (this.page = 'audio')],
        [messages.video, () => (this.page = 'video')],
        [messages.controls, () => (this.page = 'controls')],
      ],
      [
        [events.isFirstPerson() ? messages.seeBehind : messages.seeEyes, closeThen(events.onChangeView)],
        [messages.centerView, closeThen(events.onCenter)],
      ],
      [
        [messages.leaveVr, closeThen(events.onLeaveVr)],
        [messages.leaveGame, closeThen(events.onLeaveGame)],
      ],
    ];
    const buttons = rows.flatMap((row, rowIndex) =>
      row.map(([label, press], index) => this.button(label, [index, row.length, 1 + rowIndex], press))
    );
    // In the middle, at the bottom.
    const resume = this.button(messages.resume, [1, 3, LAST_ROW], () => this.close(), GREEN);
    return [...buttons, { ...resume, drawIcon: drawPlayIcon }];
  }

  private sliderButtons({ setting, label, show }: Slider, row: number): BoardButton[] {
    const { settings } = this;
    const change = (direction: 1 | -1) => () => settings.change(nudge(settings.values, setting, direction));
    return [
      this.button(language.messages[label], [0, COLUMNS, row, 4]),
      this.button('−', [4, COLUMNS, row], change(-1)),
      this.button(show(settings.values[setting]), [5, COLUMNS, row, 2]),
      this.button('+', [7, COLUMNS, row], change(1)),
    ];
  }

  private shadowButtons(row: number): BoardButton[] {
    const { settings } = this;
    const choices = SHADOWS.map((shadows, index) => {
      const isChosen = settings.values.shadows === shadows;
      const name = language.messages[shadows];
      const label = isChosen ? `✓ ${name}` : name;
      return this.button(label, [3 + index, 6, row], () => settings.change({ shadows }));
    });
    return [this.button(language.messages.shadows, [0, 6, row, 3]), ...choices];
  }
}
