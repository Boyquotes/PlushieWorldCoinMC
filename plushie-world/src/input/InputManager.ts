import { Vector2 } from 'three';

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

type Action = keyof typeof KEYS;

/**
 * The keyboard, and the mouse once captured by a click in the game. Off until `enable`: the menu needs the keys too
 * (its room code has W, A, S, and D in it).
 */
export class InputManager {
  /** A click in the game; true if it did something, otherwise it captures the mouse. */
  onClick: () => boolean = () => false;
  /** Where the mouse points on the screen, from -1 to 1 (up and right): its middle once the mouse is captured. */
  readonly pointer = new Vector2();

  private readonly element: HTMLElement;
  private enabled = false;
  private readonly held = new Set<string>();
  private jumpPressed = false;
  private look = { x: 0, y: 0 };
  private zoom = 0;

  constructor(element: HTMLElement) {
    this.element = element;
    element.addEventListener('click', () => this.onClick() || this.captureMouse());
    document.addEventListener('pointerlockchange', () => this.pointer.set(0, 0));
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
    this.captureMouse();
  }

  /** The keys and the mouse are for something else, until `enable`. */
  disable() {
    this.enabled = false;
    this.held.clear();
    this.jumpPressed = false;
    document.exitPointerLock();
  }

  /** Hides the pointer and turns the view with it; the browser may refuse (it needs a recent click). */
  private captureMouse() {
    Promise.resolve(this.element.requestPointerLock()).catch(() => {});
  }

  isHeld(action: Action): boolean {
    return KEYS[action].some((code) => this.held.has(code));
  }

  /** The keys held, as a direction: x to the right, y forward. */
  get move(): { x: number; y: number } {
    return {
      x: Number(this.isHeld('right')) - Number(this.isHeld('left')),
      y: Number(this.isHeld('forward')) - Number(this.isHeld('backward')),
    };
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

  /** The mouse's movement since the last call. */
  takeLook(): { x: number; y: number } {
    const look = this.look;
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
    if (event.code === KEYS.jump[0] && !event.repeat) this.jumpPressed = true;
  }

  private onMouseMove(event: MouseEvent) {
    if (document.pointerLockElement !== this.element) {
      this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
      return;
    }
    this.look.x += event.movementX;
    this.look.y += event.movementY;
  }

  private onWheel(event: WheelEvent) {
    event.preventDefault();
    this.zoom += event.deltaY;
  }
}
