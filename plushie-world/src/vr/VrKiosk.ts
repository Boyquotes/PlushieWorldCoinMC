import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { KioskSearch, labelOf, type KioskEvents } from '../kiosk/KioskSearch.ts';
import { DIGITS, LAYOUTS } from '../kiosk/layouts.ts';
import { ERASE, SPACE } from '../kiosk/typing.ts';
import type { CoinSummary } from '../market/coins.ts';
import { BLUE, ButtonBoard, GOLD, NAVY, NIGHT, WHITE, type BoardButton } from './ButtonBoard.ts';

const RESULT_COLUMNS = 3;
const RESULT_ROWS = 2;
const LAYOUT_COLUMNS = 4;
/** Below the text, the results, the digits, and the largest keyboard. */
const LAST_ROW = 9;

/** The kiosk's keyboard in the headset. */
export class VrKiosk extends ButtonBoard {
  private readonly events: KioskEvents;
  private readonly search = new KioskSearch(() => this.refresh());
  private choosesLayout = false;
  private removable = false;

  constructor(rig: THREE.Object3D, events: KioskEvents) {
    super(rig);
    this.events = events;
  }

  setRemovable(removable: boolean) {
    this.removable = removable;
    this.refresh();
  }

  protected onOpen() {
    this.search.clear();
    this.choosesLayout = false;
    this.events.onOpen();
  }

  protected onClose() {
    this.events.onClose();
  }

  protected title(): string {
    return this.choosesLayout ? language.messages.keyboard : this.search.text || language.messages.typeName;
  }

  protected createButtons(): BoardButton[] {
    if (this.choosesLayout) return this.layoutButtons();
    return [...this.resultButtons(), ...this.keyButtons(), ...this.actionButtons()];
  }

  private resultButtons(): BoardButton[] {
    const { search } = this;
    const results: readonly CoinSummary[] = search.isSearching ? [] : search.results;
    if (results.length === 0) return [this.button(search.message, [0, 1, 1])];
    return results.slice(0, RESULT_COLUMNS * RESULT_ROWS).map((coin, index) => {
      const place = [index % RESULT_COLUMNS, RESULT_COLUMNS, 1 + Math.floor(index / RESULT_COLUMNS)] as const;
      const choose = () => {
        this.close();
        this.events.onChoose(coin.id);
      };
      return this.button(labelOf(coin), place, choose, GOLD, NIGHT);
    });
  }

  private keyButtons(): BoardButton[] {
    const rows = [DIGITS, ...this.search.layout.rows];
    return rows.flatMap((row, rowIndex) =>
      row.map((key, index) =>
        this.button(key, [index, row.length, 1 + RESULT_ROWS + rowIndex], () => this.search.press(key), BLUE, WHITE)
      )
    );
  }

  private actionButtons(): BoardButton[] {
    const { messages } = language;
    const actions: [label: string, press: () => void][] = [
      [this.search.layout.label, () => (this.choosesLayout = true)],
      [messages.space, () => this.search.press(SPACE)],
      [`${ERASE} ${messages.erase}`, () => this.search.press(ERASE)],
    ];
    if (this.removable) {
      actions.push([
        messages.removeBox,
        () => {
          this.close();
          this.events.onRemove();
        },
      ]);
    }
    actions.push([messages.close, () => this.close()]);
    return actions.map(([label, press], index) => this.button(label, [index, actions.length, LAST_ROW], press, NAVY));
  }

  private layoutButtons(): BoardButton[] {
    return LAYOUTS.map(({ id, label }, index) => {
      const place = [index % LAYOUT_COLUMNS, LAYOUT_COLUMNS, 1 + Math.floor(index / LAYOUT_COLUMNS)] as const;
      return this.button(label, place, () => {
        this.search.setLayout(id);
        this.choosesLayout = false;
      });
    });
  }
}
