import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { vrControls } from '../pause/controls.ts';
import type { HudText } from '../ui/Hud.ts';
import { Board } from './Board.ts';

const NIGHT = 'rgb(16 38 58 / 90%)';
const WHITE = '#ffffff';
const GOLD = '#f5b301';
const GRAY = '#b8c6d1';
/** The controls of each line of the wrist's help; the last line is for debug games. */
const HELP_LINES = [[0, 1], [2, 3], [4], [5, 6], [7]];

/** What the screen says, in the headset: the coins at the top of the view, more on the left wrist, and the announcements before the eyes. */
export class VrHud {
  private readonly wrist = new Board(0.19, 0.136, 2650);
  private readonly coins = new Board(0.62, 0.075, 1100);
  private readonly announcement = new Board(1.5, 0.3, 500);
  private shown = '';

  constructor(camera: THREE.Camera) {
    this.wrist.mesh.position.set(0, 0.1, 0.05);
    this.wrist.mesh.rotation.x = -0.9;
    this.announcement.mesh.position.set(0, 0.35, -2);
    this.coins.mesh.position.set(0, 0.52, -1.6);
    this.coins.mesh.rotation.x = 0.3;
    camera.add(this.announcement.mesh, this.coins.mesh);
  }

  /** `leftHand`: null while its controller is not there. `clear`: something else must be seen. */
  update(text: HudText, debug: boolean, leftHand: THREE.Object3D | null, clear: boolean) {
    if (leftHand && this.wrist.mesh.parent !== leftHand) leftHand.add(this.wrist.mesh);
    this.wrist.mesh.visible = leftHand !== null && !clear;
    this.coins.mesh.visible = !clear;
    this.announcement.mesh.visible = text.announcement !== '';
    const key = JSON.stringify([text, debug, language.current.code]);
    if (key === this.shown) return;
    this.shown = key;
    this.drawWrist(text, debug);
    this.drawCoins(text.coins);
    this.drawAnnouncement(text.announcement);
  }

  hide() {
    this.coins.mesh.visible = false;
    this.wrist.mesh.visible = false;
    this.announcement.mesh.visible = false;
  }

  private drawWrist({ status, coins }: HudText, debug: boolean) {
    const { wrist } = this;
    const { width, height } = wrist;
    wrist.draw(NIGHT, () => {
      wrist.write(status, width / 2, height * 0.13, 40, WHITE, width * 0.92);
      wrist.write(coins, width / 2, height * 0.32, 46, GOLD, width * 0.92);
      const controls = vrControls(language.messages).map(([input, action]) => `${input} ${action}`);
      const lines = HELP_LINES.map((places) => places.map((place) => controls[place]).join(' · '));
      const help = debug ? lines : lines.slice(0, -1);
      help.forEach((line, index) => wrist.write(line, width / 2, height * (0.48 + index * 0.115), 24, GRAY, width * 0.94));
    });
  }

  private drawCoins(text: string) {
    const { width, height } = this.coins;
    this.coins.draw(NIGHT, () => this.coins.write(`${text} · Y ${language.messages.menu}`, width / 2, height / 2, 38, GOLD, width * 0.94));
  }

  private drawAnnouncement(text: string) {
    const { width, height } = this.announcement;
    this.announcement.draw(NIGHT, () => this.announcement.write(text, width / 2, height / 2, 64, GOLD, width * 0.92));
  }
}
