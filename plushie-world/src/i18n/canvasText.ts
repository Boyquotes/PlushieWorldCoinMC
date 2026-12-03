import { language } from './language.ts';
import { wrapText } from './wrapText.ts';

const LINE_HEIGHT = 1.28;
const MIN_FONT_SIZE = 16;
const RIGHT_TO_LEFT = /\p{Script=Arabic}/u;

/** Ready to draw this text: the fonts of the player's language, and the way the text is read. */
export function setFont(context: CanvasRenderingContext2D, text: string, size: number, weight = 700, fonts = language.current.fonts) {
  context.font = `${weight} ${size}px ${fonts ? `${fonts}, ` : ''}system-ui, sans-serif`;
  context.direction = RIGHT_TO_LEFT.test(text) ? 'rtl' : 'ltr';
}

/** The lines of a text, smaller if it has to be: on one line if no height is given. The font is left set. */
export function fitText(context: CanvasRenderingContext2D, text: string, width: number, height: number | undefined, size: number, weight = 700) {
  const fits = (line: string) => context.measureText(line).width <= width;
  for (let fontSize = size; ; fontSize--) {
    setFont(context, text, fontSize, weight);
    const lineHeight = fontSize * LINE_HEIGHT;
    const lines = height === undefined ? [text] : wrapText(text, fits, language.current.code);
    const done = lines.every(fits) && lines.length * lineHeight <= (height ?? Infinity);
    if (done || fontSize <= MIN_FONT_SIZE) return { lines, lineHeight };
  }
}
