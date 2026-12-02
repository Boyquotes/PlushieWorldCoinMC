import type { PriceBoxBlock } from '../world/layout.ts';

/** The boxes whose symbol or name has this text in it, those whose symbol starts with it first; all for an empty text. */
export function searchBoxes(text: string, boxes: readonly PriceBoxBlock[]): PriceBoxBlock[] {
  const wanted = text.trim().toUpperCase();
  const starts = ({ symbol }: PriceBoxBlock) => symbol.startsWith(wanted);
  const matches = boxes.filter((box) => box.symbol.includes(wanted) || box.name.toUpperCase().includes(wanted));
  return [...matches.filter(starts), ...matches.filter((box) => !starts(box))];
}
