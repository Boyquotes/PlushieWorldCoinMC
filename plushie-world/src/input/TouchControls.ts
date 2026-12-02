import { byId } from '../ui/dom.ts';
import type { Action, InputManager } from './InputManager.ts';

/** The stick pushed farther than this share of its way runs. */
const RUN_FROM = 0.9;
/** A finger turns the view this many times more than a mouse. */
const LOOK_FACTOR = 2;
/** Wheel units for each pixel two fingers come closer or apart. */
const PINCH_FACTOR = 4;

/** On touch screens: a stick, buttons, and the rest of the screen to look around (one finger) and zoom (two). */
export class TouchControls {
  private readonly input: InputManager;
  private readonly stick = byId('touch-stick');
  private readonly knob = byId('touch-knob');
  private readonly downButton = byId('touch-down');
  /** The fingers on the world, and where they are. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private stickPointer: number | null = null;

  constructor(input: InputManager, world: HTMLElement) {
    this.input = input;
    this.bindStick();
    this.bindButton(byId('touch-jump'), 'jump');
    this.bindButton(this.downButton, 'down');
    this.bindWorld(world);
  }

  /** Flying has one more button: down. */
  setFlying(flying: boolean) {
    this.downButton.hidden = !flying;
    this.input.release('down');
  }

  private bindStick() {
    const { stick } = this;
    stick.addEventListener('pointerdown', (event) => {
      if (this.stickPointer !== null) return;
      this.stickPointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      this.moveStick(event);
    });
    stick.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.stickPointer) this.moveStick(event);
    });
    stick.addEventListener('lostpointercapture', (event) => {
      if (event.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.knob.style.translate = '';
      this.input.setStick(0, 0);
      this.input.release('run');
    });
  }

  private moveStick({ clientX, clientY }: PointerEvent) {
    const { left, top, width } = this.stick.getBoundingClientRect();
    const radius = width / 2;
    let x = (clientX - left) / radius - 1;
    let y = (clientY - top) / radius - 1;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    this.knob.style.translate = `${x * radius}px ${y * radius}px`;
    this.input.setStick(x, -y);
    if (length > RUN_FROM) this.input.hold('run');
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
