import * as THREE from 'three';
import { apiUrl } from './api.ts';
import { wait } from './wait.ts';

const RETRY_MS = 15_000;

/** Decoded logo bitmaps shared between coin stands and collectible coins, so each logo is fetched once. */
const cachedImages = new Map<number, ImageBitmap>();
const pendingImages = new Map<number, Promise<ImageBitmap>>();

/** A coin's raw logo bitmap; waits as long as plushie-api does not give it, or until `signal` says to stop (then null). */
export async function loadLogoImage(coinId: number, signal: AbortSignal): Promise<ImageBitmap | null> {
  const cached = cachedImages.get(coinId);
  if (cached) return signal.aborted ? null : cached;

  while (!signal.aborted) {
    try {
      const image = await fetchSharedImage(coinId, signal);
      return signal.aborted ? null : image;
    } catch {
      if (signal.aborted) return null;
      await wait(RETRY_MS, signal);
    }
  }
  return null;
}

/** A coin's logo; waits as long as plushie-api does not give it, or until `signal` says to stop (then null). */
export async function loadLogo(coinId: number, signal: AbortSignal): Promise<THREE.Texture | null> {
  const image = await loadLogoImage(coinId, signal);
  return !image || signal.aborted ? null : roundTexture(image);
}

function fetchSharedImage(coinId: number, signal: AbortSignal): Promise<ImageBitmap> {
  let pending = pendingImages.get(coinId);
  if (!pending) {
    pending = loadImage(`${apiUrl()}/logos/${coinId}`)
      .then((image) => {
        cachedImages.set(coinId, image);
        return image;
      })
      .finally(() => {
        pendingImages.delete(coinId);
      });
    pendingImages.set(coinId, pending);
  }
  return raceAbort(pending, signal);
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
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
