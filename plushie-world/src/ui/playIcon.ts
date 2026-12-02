import { CMC_LOGO_PATH, CMC_LOGO_SIZE } from './cmcLogoPath.ts';

const SVG = 'http://www.w3.org/2000/svg';
const SIZE = 48;
/** In a square of 48: a play triangle with round corners, and the middle and the width of the logo in it. */
const TRIANGLE = 'M8 5 L44 24 L8 43 Z';
const LOGO = { x: 19.5, y: 24, size: 24 };

const TRIANGLE_COLOR = '#ffffff';
const LOGO_COLOR = '#3861fb';

/** A play icon with CoinMarketCap's logo in it. */
export function createPlayIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG, 'svg');
  icon.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
  icon.setAttribute('aria-hidden', 'true');
  const triangle = createPath(TRIANGLE, 'play-triangle');
  const logo = createPath(CMC_LOGO_PATH, 'play-logo');
  const scale = LOGO.size / CMC_LOGO_SIZE;
  logo.setAttribute('transform', `translate(${LOGO.x - LOGO.size / 2} ${LOGO.y - LOGO.size / 2}) scale(${scale})`);
  icon.append(triangle, logo);
  return icon;
}

/** The same on a canvas, in a square of this size. */
export function drawPlayIcon(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.save();
  context.translate(x, y);
  context.scale(size / SIZE, size / SIZE);
  const triangle = new Path2D(TRIANGLE);
  context.fillStyle = context.strokeStyle = TRIANGLE_COLOR;
  context.lineWidth = 5;
  context.lineJoin = 'round';
  context.fill(triangle);
  context.stroke(triangle);
  context.translate(LOGO.x - LOGO.size / 2, LOGO.y - LOGO.size / 2);
  context.scale(LOGO.size / CMC_LOGO_SIZE, LOGO.size / CMC_LOGO_SIZE);
  context.fillStyle = LOGO_COLOR;
  context.fill(new Path2D(CMC_LOGO_PATH));
  context.restore();
}

function createPath(shape: string, className: string): SVGPathElement {
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', shape);
  path.setAttribute('class', className);
  return path;
}
