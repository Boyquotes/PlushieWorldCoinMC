import * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { Board } from './Board.ts';

/** From the eyes. */
const DISTANCE = 1.4;
const BELOW_EYES = 0.15;
const WIDTH = 1.3;
const HEIGHT = 1;
const PIXELS_PER_METER = 800;
const PADDING = 28;
const GAP = 8;
const ROW_HEIGHT = 66;
/** An icon's place in its button: from its left, and from its top and bottom. */
const ICON_START = 0.14;
const ICON_GAP = 5;

export const NIGHT = '#10263a';
export const BLUE = '#2f7fb8';
export const NAVY = '#1d4f77';
export const GREEN = '#17a05d';
export const GOLD = '#f5b301';
export const WHITE = '#ffffff';
const CORAL = '#f0876a';

export interface BoardButton {
  label: string;
  x: number;
  y: number;
  width: number;
  color: string;
  textColor: string;
  /** None: only a text. */
  press?: () => void;
  /** Drawn before the text, in a square of this size. */
  drawIcon?: (context: CanvasRenderingContext2D, x: number, y: number, size: number) => void;
}

/** Where the head is, in the headset's own space. */
export interface Head {
  position: THREE.Vector3;
  yaw: number;
}

/** A board before the player in VR, with a title and rows of buttons pressed with the laser. */
export abstract class ButtonBoard {
  private readonly board = new Board(WIDTH, HEIGHT, PIXELS_PER_METER);
  private buttons: BoardButton[] = [];
  private aimed = -1;

  constructor(rig: THREE.Object3D) {
    rig.add(this.board.mesh);
    language.follow(() => this.refresh());
  }

  get isOpen(): boolean {
    return this.board.mesh.visible;
  }

  open(head: Head) {
    const { mesh } = this.board;
    mesh.position.copy(head.position);
    mesh.position.x -= Math.sin(head.yaw) * DISTANCE;
    mesh.position.y -= BELOW_EYES;
    mesh.position.z -= Math.cos(head.yaw) * DISTANCE;
    mesh.rotation.y = head.yaw;
    mesh.visible = true;
    this.aimed = -1;
    this.onOpen();
    this.draw();
  }

  close() {
    if (!this.isOpen) return;
    this.board.mesh.visible = false;
    this.onClose();
  }

  /** Lights up the button the laser is on. Returns how far along it the board is, or null if it is elsewhere. */
  aim(raycaster: THREE.Raycaster): number | null {
    const [hit] = raycaster.intersectObject(this.board.mesh, false);
    const aimed = hit?.uv ? this.buttonAt(hit.uv) : -1;
    if (aimed !== this.aimed) {
      this.aimed = aimed;
      this.draw();
    }
    return hit?.distance ?? null;
  }

  get isButtonAimed(): boolean {
    return this.aimed !== -1;
  }

  /** The trigger was pressed. */
  press() {
    this.buttons[this.aimed]?.press?.();
    this.refresh();
  }

  /** Draws it again, if it is seen. */
  refresh() {
    if (this.isOpen) this.draw();
  }

  protected abstract onOpen(): void;
  protected abstract onClose(): void;
  protected abstract title(): string;
  protected abstract createButtons(): BoardButton[];

  /** One of so many columns of a row; the title is row 0. `span`: how many columns it takes. */
  protected button(
    label: string,
    [column, columns, row, span = 1]: readonly [column: number, columns: number, row: number, span?: number],
    press?: () => void,
    color = press ? BLUE : NIGHT,
    textColor = WHITE
  ): BoardButton {
    const width = (this.board.width - 2 * PADDING - (columns - 1) * GAP) / columns;
    const x = PADDING + column * (width + GAP);
    return { label, x, y: rowTop(row), width: span * width + (span - 1) * GAP, color, textColor, press };
  }

  private buttonAt(uv: THREE.Vector2): number {
    const x = uv.x * this.board.width;
    const y = (1 - uv.y) * this.board.height;
    return this.buttons.findIndex(
      (button) =>
        button.press && x >= button.x && x < button.x + button.width && y >= button.y && y < button.y + ROW_HEIGHT
    );
  }

  private draw() {
    const { board } = this;
    this.buttons = this.createButtons();
    board.draw(NIGHT, () => {
      board.fillRect(PADDING, PADDING, board.width - 2 * PADDING, ROW_HEIGHT, WHITE);
      board.write(this.title(), board.width / 2, PADDING + ROW_HEIGHT / 2, 38, NIGHT, board.width * 0.8);
      this.buttons.forEach(({ label, x, y, width, color, textColor, drawIcon }, index) => {
        board.fillRect(x, y, width, ROW_HEIGHT, index === this.aimed ? CORAL : color);
        const iconSpace = drawIcon ? ROW_HEIGHT : 0;
        drawIcon?.(board.context, x + GAP + width * ICON_START, y + ICON_GAP, ROW_HEIGHT - 2 * ICON_GAP);
        const middle = x + (width + iconSpace) / 2;
        board.write(label, middle, y + ROW_HEIGHT / 2, 32, textColor, (width - iconSpace) * 0.94);
      });
    });
  }
}

function rowTop(row: number): number {
  return PADDING + row * (ROW_HEIGHT + GAP);
}
