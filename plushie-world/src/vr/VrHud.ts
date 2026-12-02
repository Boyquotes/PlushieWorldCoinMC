import type * as THREE from 'three';
import type { HudText } from '../ui/Hud.ts';
import { Board } from './Board.ts';

const NIGHT = 'rgb(16 38 58 / 90%)';
const WHITE = '#ffffff';
const GOLD = '#f5b301';
const GRAY = '#b8c6d1';
const HELP = ['Left stick: move · Right stick: turn', 'A: jump (twice: higher) · Trigger: press', 'Right stick click: view · Y: center', 'Left stick click: day or night'];
const HELP_DEBUG = 'X: fly (A: up, B: down)';

/** What the screen says, in the headset: on the left wrist, and the announcements before the eyes. */
export class VrHud {
  private readonly wrist = new Board(0.19, 0.136, 2650);
  private readonly announcement = new Board(1.5, 0.3, 500);
  private shown = '';

  constructor(camera: THREE.Camera) {
    this.wrist.mesh.position.set(0, 0.1, 0.05);
    this.wrist.mesh.rotation.x = -0.9;
    this.announcement.mesh.position.set(0, 0.35, -2);
    camera.add(this.announcement.mesh);
  }

  /** `leftHand`: null while its controller is not there, or something else must be seen. */
  update(text: HudText, debug: boolean, leftHand: THREE.Object3D | null) {
    if (leftHand && this.wrist.mesh.parent !== leftHand) leftHand.add(this.wrist.mesh);
    this.wrist.mesh.visible = leftHand !== null;
    this.announcement.mesh.visible = text.announcement !== '';
    const key = JSON.stringify([text, debug]);
    if (key === this.shown) return;
    this.shown = key;
    this.drawWrist(text, debug);
    this.drawAnnouncement(text.announcement);
  }

  hide() {
    this.wrist.mesh.visible = false;
    this.announcement.mesh.visible = false;
  }

  private drawWrist({ status, coins }: HudText, debug: boolean) {
    const { wrist } = this;
    const { width, height } = wrist;
    wrist.draw(NIGHT, () => {
      wrist.write(status, width / 2, height * 0.13, 40, WHITE, width * 0.92);
      wrist.write(coins, width / 2, height * 0.32, 46, GOLD, width * 0.92);
      const help = debug ? [...HELP, HELP_DEBUG] : HELP;
      help.forEach((line, index) => wrist.write(line, width / 2, height * (0.48 + index * 0.115), 24, GRAY, width * 0.94));
    });
  }

  private drawAnnouncement(text: string) {
    const { width, height } = this.announcement;
    this.announcement.draw(NIGHT, () => this.announcement.write(text, width / 2, height / 2, 64, GOLD, width * 0.92));
  }
}
