import * as THREE from 'three';
import { apiUrl } from './api.ts';
import { wait } from './wait.ts';

const RETRY_MS = 15_000;

/** A coin's logo; waits as long as plushie-api does not give it, or until `signal` says to stop (then null). */
export async function loadLogo(coinId: number, signal: AbortSignal): Promise<THREE.Texture | null> {
  while (!signal.aborted) {
    try {
      const image = await loadImage(`${apiUrl()}/logos/${coinId}`);
      return signal.aborted ? null : roundTexture(image);
    } catch {
      await wait(RETRY_MS, signal);
    }
  }
  return null;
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
  // Behind dark and transparent ones, which the night would hide.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, size, size);
  context.drawImage(image, 0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
