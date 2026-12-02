import { roundPose, type Pose } from './pose.ts';

/** Seconds between two poses while moving, and while standing still. */
const SEND_INTERVAL = 1 / 15;
const KEEP_ALIVE = 1;

/** Sends the player's pose at a steady rate, and rarely while it does not change. */
export class PoseSender {
  private readonly send: (pose: Pose) => void;
  private sinceLastSend = Infinity;
  private lastSent = '';

  constructor(send: (pose: Pose) => void) {
    this.send = send;
  }

  update(deltaTime: number, pose: Pose) {
    this.sinceLastSend += deltaTime;
    if (this.sinceLastSend < SEND_INTERVAL) return;
    const rounded = roundPose(pose);
    const key = JSON.stringify(rounded);
    if (key === this.lastSent && this.sinceLastSend < KEEP_ALIVE) return;
    this.lastSent = key;
    this.sinceLastSend = 0;
    this.send(rounded);
  }

  /** The next pose goes out at once (someone new is there to see it). */
  sendNow() {
    this.sinceLastSend = Infinity;
  }
}
