import * as THREE from 'three';
import { EMPTY_TEXT, ERASE, KEYS, KioskSearch, NO_RESULT, type KioskEvents } from '../kiosk/KioskSearch.ts';
import { Board } from './Board.ts';

/** From the eyes. */
const DISTANCE = 1.4;
const BELOW_EYES = 0.15;
const WIDTH = 1.3;
const HEIGHT = 0.95;
const PIXELS_PER_METER = 800;
const PADDING = 28;
const GAP = 10;
const ROW_HEIGHT = 78;
const KEY_COLUMNS = 9;
const RESULT_COLUMNS = 3;
const RESULT_ROWS = 3;

const NIGHT = '#10263a';
const BLUE = '#2f7fb8';
const GOLD = '#f5b301';
const CORAL = '#f0876a';
const WHITE = '#ffffff';

interface Button {
  label: string;
  x: number;
  y: number;
  width: number;
  color: string;
  textColor: string;
  press: () => void;
}

/** The kiosk's keyboard in the headset: a board before the player, pressed with the laser. */
export class VrKiosk {
  private readonly events: KioskEvents;
  private readonly board = new Board(WIDTH, HEIGHT, PIXELS_PER_METER);
  private search = new KioskSearch();
  private buttons: Button[] = [];
  private aimed = -1;
  private removable = false;

  constructor(rig: THREE.Object3D, events: KioskEvents) {
    this.events = events;
    rig.add(this.board.mesh);
  }

  get isOpen(): boolean {
    return this.board.mesh.visible;
  }

  setRemovable(removable: boolean) {
    this.removable = removable;
    if (this.isOpen) this.draw();
  }

  /** Before the head, in the headset's own space. */
  open(head: { position: THREE.Vector3; yaw: number }) {
    const { mesh } = this.board;
    mesh.position.copy(head.position);
    mesh.position.x -= Math.sin(head.yaw) * DISTANCE;
    mesh.position.y -= BELOW_EYES;
    mesh.position.z -= Math.cos(head.yaw) * DISTANCE;
    mesh.rotation.y = head.yaw;
    mesh.visible = true;
    this.search = new KioskSearch();
    this.draw();
    this.events.onOpen();
  }

  close() {
    this.board.mesh.visible = false;
    this.events.onClose();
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
    this.buttons[this.aimed]?.press();
    if (this.isOpen) this.draw();
  }

  private buttonAt(uv: THREE.Vector2): number {
    const x = uv.x * this.board.width;
    const y = (1 - uv.y) * this.board.height;
    return this.buttons.findIndex(
      (button) => x >= button.x && x < button.x + button.width && y >= button.y && y < button.y + ROW_HEIGHT
    );
  }

  private draw() {
    const { board, search } = this;
    this.buttons = this.createButtons();
    board.draw(NIGHT, () => {
      board.fillRect(PADDING, PADDING, board.width - 2 * PADDING, ROW_HEIGHT, WHITE);
      board.write(search.text || EMPTY_TEXT, board.width / 2, PADDING + ROW_HEIGHT / 2, 40, NIGHT, board.width * 0.8);
      if (search.results.length === 0) {
        board.write(NO_RESULT, board.width / 2, this.rowTop(1) + ROW_HEIGHT / 2, 36, WHITE, board.width * 0.8);
      }
      this.buttons.forEach(({ label, x, y, width, color, textColor }, index) => {
        board.fillRect(x, y, width, ROW_HEIGHT, index === this.aimed ? CORAL : color);
        board.write(label, x + width / 2, y + ROW_HEIGHT / 2, 34, textColor, width * 0.9);
      });
    });
  }

  private createButtons(): Button[] {
    const { search } = this;
    const results = search.results.slice(0, RESULT_COLUMNS * RESULT_ROWS).map(({ symbol, name }, index) =>
      this.createButton(`${symbol} · ${name}`, index, RESULT_COLUMNS, 1, GOLD, NIGHT, () => {
        this.close();
        this.events.onChoose(symbol);
      })
    );
    const keys = KEYS.map((key, index) =>
      this.createButton(key, index, KEY_COLUMNS, 1 + RESULT_ROWS, BLUE, WHITE, () => search.press(key))
    );
    const lastRow = 1 + RESULT_ROWS + Math.ceil(KEYS.length / KEY_COLUMNS);
    const actions = [this.createButton('Close', 1, 2, lastRow, BLUE, WHITE, () => this.close())];
    if (this.removable) {
      actions.push(
        this.createButton('Remove the box', 0, 2, lastRow, BLUE, WHITE, () => {
          this.close();
          this.events.onRemove();
        })
      );
    }
    return [...results, ...keys, ...actions].map((button) =>
      button.label === ERASE ? { ...button, color: CORAL } : button
    );
  }

  /** `index`: its place in a grid of so many columns that starts at `firstRow`. */
  private createButton(
    label: string,
    index: number,
    columns: number,
    firstRow: number,
    color: string,
    textColor: string,
    press: () => void
  ): Button {
    const width = (this.board.width - 2 * PADDING - (columns - 1) * GAP) / columns;
    const x = PADDING + (index % columns) * (width + GAP);
    const y = this.rowTop(firstRow + Math.floor(index / columns));
    return { label, x, y, width, color, textColor, press };
  }

  private rowTop(row: number): number {
    return PADDING + row * (ROW_HEIGHT + GAP);
  }
}
