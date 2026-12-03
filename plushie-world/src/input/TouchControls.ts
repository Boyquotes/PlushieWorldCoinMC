import { byId } from '../ui/dom.ts';
import type { Action, InputManager } from './InputManager.ts';
import { TouchStick } from './TouchStick.ts';

/** The stick pushed farther than this share of its way runs. */
const RUN_FROM = 0.9;
/** A finger turns the view this many times more than a mouse. */
const LOOK_FACTOR = 2;
/** Wheel units for each pixel two fingers come closer or apart. */
const PINCH_FACTOR = 4;

/**
 * On touch screens: a stick to move, another to look around, buttons, and the rest of the screen to look around
 * too (one finger) and zoom (two).
 */
export class TouchControls {
  private readonly input: InputManager;
  private readonly downButton = byId('touch-down');
  /** The fingers on the world, and where they are. */
  private readonly fingers = new Map<number, { x: number; y: number }>();

  constructor(input: InputManager, world: HTMLElement) {
    this.input = input;
    new TouchStick(byId('touch-stick'), byId('touch-knob'), (x, y) => this.moveStick(x, y));
    new TouchStick(byId('touch-look-stick'), byId('touch-look-knob'), (x, y) => input.setLookStick(x, y));
    this.bindButton(byId('touch-jump'), 'jump');
    this.bindButton(this.downButton, 'down');
    this.bindWorld(world);
  }

  /** Flying has one more button: down. */
  setFlying(flying: boolean) {
    this.downButton.hidden = !flying;
    this.input.release('down');
  }

  private moveStick(x: number, y: number) {
    this.input.setStick(x, y);
    if (Math.hypot(x, y) > RUN_FROM) this.input.hold('run');
    else this.input.release('run');
  }

  private bindButton(button: HTMLElement, action: Action) {
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId);
      this.input.hold(action);
    });
    button.addEventListener('lostpointercapture', () => this.input.release(action));
  }

  private bindWorld(world: HTMLElement) {
    world.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return;
      world.setPointerCapture(event.pointerId);
      this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    world.addEventListener('pointermove', (event) => {
      const before = this.fingers.get(event.pointerId);
      if (!before) return;
      const distance = this.fingerDistance();
      const dx = event.clientX - before.x;
      const dy = event.clientY - before.y;
      before.x = event.clientX;
      before.y = event.clientY;
      if (this.fingers.size === 1) this.input.addLook(dx * LOOK_FACTOR, dy * LOOK_FACTOR);
      else this.input.addZoom((distance - this.fingerDistance()) * PINCH_FACTOR);
    });
    world.addEventListener('lostpointercapture', (event) => this.fingers.delete(event.pointerId));
  }

  private fingerDistance(): number {
    const [first, second] = [...this.fingers.values()];
    return first && second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
  }
}
