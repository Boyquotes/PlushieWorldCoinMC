/** A stick on the screen: a disc, whose knob follows the finger that pressed it. */
export class TouchStick {
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly onMove: (x: number, y: number) => void;
  private finger: number | null = null;

  /** `onMove`: x to the right and y up, up to a length of 1; both 0 once let go. */
  constructor(stick: HTMLElement, knob: HTMLElement, onMove: (x: number, y: number) => void) {
    this.stick = stick;
    this.knob = knob;
    this.onMove = onMove;
    stick.addEventListener('pointerdown', (event) => {
      if (this.finger !== null) return;
      this.finger = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      this.follow(event);
    });
    stick.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.finger) this.follow(event);
    });
    stick.addEventListener('lostpointercapture', (event) => {
      if (event.pointerId !== this.finger) return;
      this.finger = null;
      knob.style.translate = '';
      onMove(0, 0);
    });
  }

  private follow({ clientX, clientY }: PointerEvent) {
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
    this.onMove(x, -y);
  }
}
