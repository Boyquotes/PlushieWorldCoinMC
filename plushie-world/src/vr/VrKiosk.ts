import * as THREE from 'three';
import { EMPTY_TEXT, KioskSearch, labelOf, type KioskEvents } from '../kiosk/KioskSearch.ts';
import { DIGITS, LAYOUTS } from '../kiosk/layouts.ts';
import { ERASE, SPACE } from '../kiosk/typing.ts';
import type { CoinSummary } from '../market/coins.ts';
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
const RESULT_COLUMNS = 3;
const RESULT_ROWS = 2;
const LAYOUT_COLUMNS = 4;
/** Below the text, the results, the digits, and the largest keyboard. */
const LAST_ROW = 9;

const NIGHT = '#10263a';
const BLUE = '#2f7fb8';
const NAVY = '#1d4f77';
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
  private readonly search = new KioskSearch(() => this.isOpen && this.draw());
  private choosesLayout = false;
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
    this.search.clear();
    this.choosesLayout = false;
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
    this.buttons = this.choosesLayout ? this.layoutButtons() : this.keyboardButtons();
    board.draw(NIGHT, () => {
      board.fillRect(PADDING, PADDING, board.width - 2 * PADDING, ROW_HEIGHT, WHITE);
      const title = this.choosesLayout ? 'Choose a keyboard' : search.text || EMPTY_TEXT;
      board.write(title, board.width / 2, PADDING + ROW_HEIGHT / 2, 38, NIGHT, board.width * 0.8);
      if (!this.choosesLayout && this.results.length === 0) {
        board.write(search.message, board.width / 2, this.rowTop(1) + ROW_HEIGHT / 2, 34, WHITE, board.width * 0.8);
      }
      this.buttons.forEach(({ label, x, y, width, color, textColor }, index) => {
        board.fillRect(x, y, width, ROW_HEIGHT, index === this.aimed ? CORAL : color);
        board.write(label, x + width / 2, y + ROW_HEIGHT / 2, 32, textColor, width * 0.92);
      });
    });
  }

  private get results(): readonly CoinSummary[] {
    return this.search.isSearching ? [] : this.search.results.slice(0, RESULT_COLUMNS * RESULT_ROWS);
  }

  private keyboardButtons(): Button[] {
    const results = this.results.map((coin, index) => {
      const row = 1 + Math.floor(index / RESULT_COLUMNS);
      return this.createButton(labelOf(coin), index % RESULT_COLUMNS, RESULT_COLUMNS, row, GOLD, NIGHT, () => {
        this.close();
        this.events.onChoose(coin.id);
      });
    });
    const keyRows = [DIGITS, ...this.search.layout.rows];
    const keys = keyRows.flatMap((row, rowIndex) =>
      row.map((key, index) =>
        this.createButton(key, index, row.length, 1 + RESULT_ROWS + rowIndex, BLUE, WHITE, () => this.search.press(key))
      )
    );
    return [...results, ...keys, ...this.actionButtons()];
  }

  private actionButtons(): Button[] {
    const actions: [label: string, press: () => void][] = [
      [this.search.layout.label, () => (this.choosesLayout = true)],
      ['Space', () => this.search.press(SPACE)],
      [`${ERASE} Erase`, () => this.search.press(ERASE)],
    ];
    if (this.removable) {
      actions.push([
        'Remove the box',
        () => {
          this.close();
          this.events.onRemove();
        },
      ]);
    }
    actions.push(['Close', () => this.close()]);
    return actions.map(([label, press], index) =>
      this.createButton(label, index, actions.length, LAST_ROW, NAVY, WHITE, press)
    );
  }

  private layoutButtons(): Button[] {
    return LAYOUTS.map(({ id, label }, index) => {
      const row = 1 + Math.floor(index / LAYOUT_COLUMNS);
      return this.createButton(label, index % LAYOUT_COLUMNS, LAYOUT_COLUMNS, row, BLUE, WHITE, () => {
        this.search.setLayout(id);
        this.choosesLayout = false;
      });
    });
  }

  /** In a row of so many columns. */
  private createButton(
    label: string,
    column: number,
    columns: number,
    row: number,
    color: string,
    textColor: string,
    press: () => void
  ): Button {
    const width = (this.board.width - 2 * PADDING - (columns - 1) * GAP) / columns;
    return { label, x: PADDING + column * (width + GAP), y: this.rowTop(row), width, color, textColor, press };
  }

  private rowTop(row: number): number {
    return PADDING + row * (ROW_HEIGHT + GAP);
  }
}
