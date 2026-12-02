import * as THREE from 'three';
import { apiUrl } from './api.ts';

const RETRY_MS = 15_000;

/** A coin's logo; waits as long as plushie-api does not give it. */
export async function loadLogo(symbol: string): Promise<THREE.Texture> {
  for (;;) {
    try {
      return roundTexture(await loadImage(`${apiUrl()}/logos/${symbol}`));
    } catch {
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}

async function loadImage(url: string): Promise<ImageBitmap> {
  // Always asked again: a failure kept by the browser would last.
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`No image at ${url}`);
  return createImageBitmap(await response.blob());
}

/** Some logos are round, others square: all are shown round. */
function roundTexture(image: ImageBitmap): THREE.Texture {
  const canvas = document.createElement('canvas');
  const size = (canvas.width = canvas.height = image.width);
  const context = canvas.getContext('2d')!;
  context.arc(size / 2, size / 2, size / 2, 0, 2 * Math.PI);
  context.clip();
  context.drawImage(image, 0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
