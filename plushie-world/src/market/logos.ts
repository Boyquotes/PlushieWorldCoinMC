import * as THREE from 'three';
import { apiUrl } from './api.ts';

const RETRY_MS = 15_000;

/** A coin's logo; waits as long as plushie-api does not give it. */
export async function loadLogo(symbol: string): Promise<THREE.Texture> {
  const loader = new THREE.ImageLoader();
  for (;;) {
    try {
      return roundTexture(await loader.loadAsync(`${apiUrl()}/logos/${symbol}`));
    } catch {
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}

/** Some logos are round, others square: all are shown round. */
function roundTexture(image: HTMLImageElement): THREE.Texture {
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
