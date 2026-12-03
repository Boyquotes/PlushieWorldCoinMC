import { Vector2 } from 'three';
import { IS_TOUCH } from '../ui/touch.ts';

/** Keys by their place on the keyboard, so WASD is ZQSD on a French one. */
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  backward: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  /** Also up, while flying. */
  jump: ['Space'],
  down: ['KeyE'],
} as const;

/** Browsers refuse the mouse for a little more than a second after Esc. */
const CAPTURE_TRIES = 5;
const CAPTURE_RETRY_MS = 400;

/** How fast the look stick pushed to its edge turns the view: as the mouse moved this many pixels per second. */
const LOOK_STICK_SPEED = { x: 900, y: 500 };

export type Action = keyof typeof KEYS;

/**
 * The keyboard, and the mouse once captured by a click in the game. Off until `enable`: the menu needs the keys too
 * (its room code has W, A, S, and D in it).
 */
export class InputManager {
  /** A click in the game, with the mouse captured, or a finger's tap. */
  onClick: () => void = () => {};
  /** The player let the mouse go themselves (Esc). */
  onMouseFreed: () => void = () => {};
  /** Where the mouse points on the screen, from -1 to 1 (up and right): its middle once the mouse is captured. */
  readonly pointer = new Vector2();

  /** False where there is no mouse to capture. */
  capturesMouse = !IS_TOUCH;

  private readonly element: HTMLElement;
  private enabled = false;
  private readonly held = new Set<string>();
  /** Actions held on the screen rather than with keys. */
  private readonly touched = new Set<Action>();
  private stick = { x: 0, y: 0 };
  private lookStick = { x: 0, y: 0 };
  private jumpPressed = false;
  private look = { x: 0, y: 0 };
  private zoom = 0;

  constructor(element: HTMLElement) {
    this.element = element;
    element.addEventListener('click', (event) => {
      // A finger's tap points where it is; the mouse is captured first, then points at the middle of the screen.
      if (!this.capturesMouse) this.pointAt(event);
      if (this.capturesMouse && !document.pointerLockElement) this.captureMouse();
      else this.onClick();
    });
    document.addEventListener('pointerlockchange', () => {
      this.pointer.set(0, 0);
      const isFreed = !document.pointerLockElement && this.enabled && this.capturesMouse;
      // Without the focus, the window was left rather than Esc pressed.
      if (isFreed && document.hasFocus()) this.onMouseFreed();
    });
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    // Keys let go while the window is left never come back as releases.
    window.addEventListener('blur', () => this.held.clear());
    document.addEventListener('mousemove', (event) => this.onMouseMove(event));
    element.addEventListener('wheel', (event) => this.onWheel(event), { passive: false });
  }

  /** The game starts, or goes on. */
  enable() {
    this.enabled = true;
    this.hideCursor(true);
    this.captureMouse();
  }

  /** The keys and the mouse are for something else, until `enable`. */
  disable() {
    this.enabled = false;
    this.hideCursor(false);
    this.held.clear();
    this.touched.clear();
    this.stick = { x: 0, y: 0 };
    this.lookStick = { x: 0, y: 0 };
    this.jumpPressed = false;
    document.exitPointerLock?.();
  }

  /** Over the game; its buttons still show it. */
  private hideCursor(hidden: boolean) {
    this.element.style.cursor = hidden && this.capturesMouse ? 'none' : '';
  }

  /**
   * Turns the view with the mouse, which disappears. The browser may refuse: it needs a recent press, and some time
   * after Esc. It is then asked again a few times.
   */
  private captureMouse(triesLeft = CAPTURE_TRIES) {
    if (!this.capturesMouse || !this.enabled || document.pointerLockElement) return;
    Promise.resolve(this.element.requestPointerLock()).catch(() => {
      if (triesLeft > 0) setTimeout(() => this.captureMouse(triesLeft - 1), CAPTURE_RETRY_MS);
    });
  }

  isHeld(action: Action): boolean {
    return this.touched.has(action) || KEYS[action].some((code) => this.held.has(code));
  }

  /** The keys held, or the stick, as a direction of any length: x to the right, y forward. */
  get move(): { x: number; y: number } {
    return {
      x: Number(this.isHeld('right')) - Number(this.isHeld('left')) + this.stick.x,
      y: Number(this.isHeld('forward')) - Number(this.isHeld('backward')) + this.stick.y,
    };
  }

  /** On a touch screen: like `move`, up to a length of 1. */
  setStick(x: number, y: number) {
    this.stick = this.enabled ? { x, y } : { x: 0, y: 0 };
  }

  /** On a touch screen: turns the view for as long as it is pushed. x to the right, y up, up to a length of 1. */
  setLookStick(x: number, y: number) {
    this.lookStick = this.enabled ? { x, y } : { x: 0, y: 0 };
  }

  /** As if its key was pressed, until `release`. */
  hold(action: Action) {
    if (!this.enabled) return;
    if (action === 'jump') this.jumpPressed = true;
    this.touched.add(action);
  }

  release(action: Action) {
    this.touched.delete(action);
  }

  addLook(x: number, y: number) {
    if (!this.enabled) return;
    this.look.x += x;
    this.look.y += y;
  }

  addZoom(amount: number) {
    if (this.enabled) this.zoom += amount;
  }

  /** The keys held to fly up (1) or down (-1). */
  get climb(): number {
    return Number(this.isHeld('jump')) - Number(this.isHeld('down'));
  }

  /** Whether jump was pressed since the last call. */
  takeJump(): boolean {
    const pressed = this.jumpPressed;
    this.jumpPressed = false;
    return pressed;
  }

  /** The mouse's movement since the last call, `deltaTime` seconds ago, or as much with the look stick. */
  takeLook(deltaTime: number): { x: number; y: number } {
    const { x, y } = this.lookStick;
    // Squared: pushed a little, it aims precisely.
    const push = Math.hypot(x, y) * deltaTime;
    const look = {
      x: this.look.x + x * push * LOOK_STICK_SPEED.x,
      y: this.look.y - y * push * LOOK_STICK_SPEED.y,
    };
    this.look = { x: 0, y: 0 };
    return look;
  }

  /** The wheel's movement since the last call. */
  takeZoom(): number {
    const zoom = this.zoom;
    this.zoom = 0;
    return zoom;
  }

  private onKeyDown(event: KeyboardEvent) {
    if (!this.enabled || event.metaKey || event.ctrlKey) return;
    const codes: readonly string[] = Object.values(KEYS).flat();
    if (!codes.includes(event.code)) return;
    // Neither scroll the page nor press the last button clicked.
    event.preventDefault();
    this.held.add(event.code);
    if (!event.repeat && !document.pointerLockElement) this.captureMouse();
    if (event.code === KEYS.jump[0] && !event.repeat) this.jumpPressed = true;
  }

  private onMouseMove(event: MouseEvent) {
    if (document.pointerLockElement !== this.element) return;
    this.look.x += event.movementX;
    this.look.y += event.movementY;
  }

  private pointAt({ clientX, clientY }: MouseEvent) {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    this.pointer.set(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2);
  }

  private onWheel(event: WheelEvent) {
    event.preventDefault();
    this.zoom += event.deltaY;
  }
}
