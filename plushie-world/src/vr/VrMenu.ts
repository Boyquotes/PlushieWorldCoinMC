import type * as THREE from 'three';
import { VR_CONTROLS } from '../pause/controls.ts';
import { AUDIO, SHADOW_NAMES, VIEW_DISTANCE, nudge, type Slider } from '../pause/sliders.ts';
import { SHADOWS, type Settings } from '../settings/Settings.ts';
import { drawPlayIcon } from '../ui/playIcon.ts';
import { ButtonBoard, GREEN, NAVY, type BoardButton } from './ButtonBoard.ts';

export interface VrMenuEvents {
  onOpen: () => void;
  onClose: () => void;
  isMuted: () => boolean;
  onMute: () => void;
  onCenter: () => void;
  isFirstPerson: () => boolean;
  onChangeView: () => void;
  onLeaveVr: () => void;
  onLeaveGame: () => void;
}

type Page = 'main' | 'audio' | 'video' | 'controls';

const TITLES: Readonly<Record<Page, string>> = { main: 'Menu', audio: 'Audio', video: 'Video', controls: 'Controls' };
const LAST_ROW = 9;
/** A setting's row: its name, less, its value, more. */
const COLUMNS = 8;

/** The pause menu in the headset. */
export class VrMenu extends ButtonBoard {
  private readonly settings: Settings;
  private readonly events: VrMenuEvents;
  private page: Page = 'main';

  constructor(rig: THREE.Object3D, settings: Settings, events: VrMenuEvents) {
    super(rig);
    this.settings = settings;
    this.events = events;
    settings.follow(() => this.refresh());
  }

  protected onOpen() {
    this.page = 'main';
    this.events.onOpen();
  }

  protected onClose() {
    this.events.onClose();
  }

  protected title(): string {
    return TITLES[this.page];
  }

  protected createButtons(): BoardButton[] {
    if (this.page === 'main') return this.mainButtons();
    const back = this.button('Back', [0, 1, LAST_ROW], () => (this.page = 'main'), NAVY);
    return [...this.pageButtons(this.page), back];
  }

  private pageButtons(page: Exclude<Page, 'main'>): BoardButton[] {
    if (page === 'audio') return AUDIO.flatMap((slider, index) => this.sliderButtons(slider, 1 + index));
    if (page === 'video') return [...this.sliderButtons(VIEW_DISTANCE, 1), ...this.shadowButtons(2)];
    return VR_CONTROLS.flatMap(([input, action], index) => [
      this.button(input, [0, 5, 1 + index, 2]),
      this.button(action, [2, 5, 1 + index, 3]),
    ]);
  }

  private mainButtons(): BoardButton[] {
    const { events, settings } = this;
    const { night } = settings.values;
    const closeThen = (action: () => void) => () => {
      this.close();
      action();
    };
    const rows: [label: string, press: () => void][][] = [
      [
        [night ? '☀️ Switch to day' : '🌙 Switch to night', () => settings.change({ night: !night })],
        [events.isMuted() ? '🔇 Sound off' : '🔊 Sound on', events.onMute],
      ],
      [
        ['Audio', () => (this.page = 'audio')],
        ['Video', () => (this.page = 'video')],
        ['Controls', () => (this.page = 'controls')],
      ],
      [
        [events.isFirstPerson() ? 'See from behind' : 'See through its eyes', closeThen(events.onChangeView)],
        ['Center the view', closeThen(events.onCenter)],
      ],
      [
        ['Leave VR', closeThen(events.onLeaveVr)],
        ['Leave the game', closeThen(events.onLeaveGame)],
      ],
    ];
    const buttons = rows.flatMap((row, rowIndex) =>
      row.map(([label, press], index) => this.button(label, [index, row.length, 1 + rowIndex], press))
    );
    // In the middle, at the bottom.
    const resume = this.button('Resume', [1, 3, LAST_ROW], () => this.close(), GREEN);
    return [...buttons, { ...resume, drawIcon: drawPlayIcon }];
  }

  private sliderButtons({ setting, label, show }: Slider, row: number): BoardButton[] {
    const { settings } = this;
    const change = (direction: 1 | -1) => () => settings.change(nudge(settings.values, setting, direction));
    return [
      this.button(label, [0, COLUMNS, row, 4]),
      this.button('−', [4, COLUMNS, row], change(-1)),
      this.button(show(settings.values[setting]), [5, COLUMNS, row, 2]),
      this.button('+', [7, COLUMNS, row], change(1)),
    ];
  }

  private shadowButtons(row: number): BoardButton[] {
    const { settings } = this;
    const choices = SHADOWS.map((shadows, index) => {
      const isChosen = settings.values.shadows === shadows;
      const label = isChosen ? `✓ ${SHADOW_NAMES[shadows]}` : SHADOW_NAMES[shadows];
      return this.button(label, [3 + index, 6, row], () => settings.change({ shadows }));
    });
    return [this.button('Shadows', [0, 6, row, 3]), ...choices];
  }
}
