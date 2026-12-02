import { PRICE_BOXES, type PriceBoxBlock } from '../world/layout.ts';
import { searchBoxes } from './search.ts';

export const ERASE = '⌫';
export const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ERASE];
export const EMPTY_TEXT = 'Type a name or a symbol';
export const NO_RESULT = 'No box with this name';
const MAX_LENGTH = 12;

export interface KioskEvents {
  /** The keyboard opened: the keys are its own. */
  onOpen: () => void;
  onClose: () => void;
  /** A crypto was chosen. */
  onChoose: (symbol: string) => void;
  /** The box that came is to go. */
  onRemove: () => void;
}

/** What is typed at the kiosk, and the boxes found. */
export class KioskSearch {
  text = '';

  get results(): PriceBoxBlock[] {
    return searchBoxes(this.text, PRICE_BOXES);
  }

  press(key: string) {
    this.text = key === ERASE ? this.text.slice(0, -1) : (this.text + key).slice(0, MAX_LENGTH);
  }
}
