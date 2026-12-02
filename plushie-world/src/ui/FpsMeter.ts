import { byId } from './dom.ts';

/** Seconds between two readings: shorter ones would be hard to read. */
const INTERVAL = 0.5;

/** The frames drawn each second, on the screen when asked for. */
export class FpsMeter {
  private readonly element = byId('hud-fps');
  private frames = 0;
  private elapsed = 0;

  setShown(shown: boolean) {
    this.element.hidden = !shown;
  }

  /** At every frame; `deltaTime`: seconds since the one before. */
  update(deltaTime: number) {
    this.frames++;
    this.elapsed += deltaTime;
    if (this.elapsed < INTERVAL) return;
    this.element.textContent = `${Math.round(this.frames / this.elapsed)} FPS`;
    this.frames = 0;
    this.elapsed = 0;
  }
}
