import { copyText } from './clipboard.ts';
import { byId } from './dom.ts';

const COPY_KEY = 'KeyC';
const COPY_LABEL = 'Copy code (C)';
/** How long the copy button says whether it worked. */
const COPY_NOTICE_MS = 1500;

/** The text over the game: who is here, the coins, the winner, the room's code to copy, and a hint, or the crosshair once the mouse is captured. */
export class Hud {
  private readonly root = byId('hud');
  private readonly status = byId('hud-status');
  private readonly copyButton = byId<HTMLButtonElement>('hud-copy');
  private readonly coins = byId('hud-coins');
  private readonly announcement = byId('hud-announcement');
  private readonly hint = byId('hud-hint');
  private readonly crosshair = byId('hud-crosshair');
  private roomCode = '';
  private copyNoticeTimer = 0;

  constructor() {
    document.addEventListener('pointerlockchange', () => {
      const captured = document.pointerLockElement !== null;
      this.hint.hidden = captured;
      this.crosshair.hidden = !captured;
    });
    this.copyButton.addEventListener('click', () => {
      // Space must jump again, not press the button.
      this.copyButton.blur();
      void this.copyRoomCode();
    });
    window.addEventListener('keydown', (event) => {
      const alone = !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (event.code === COPY_KEY && alone) void this.copyRoomCode();
    });
  }

  show() {
    this.root.hidden = false;
  }

  /** In a room: its code can be copied. */
  setRoom(code: string, players: number) {
    this.roomCode = code;
    this.copyButton.hidden = false;
    this.status.textContent = `Room ${code} · ${players} player${players > 1 ? 's' : ''}`;
  }

  /** Not in a room. */
  setAlone(text: string) {
    this.roomCode = '';
    this.copyButton.hidden = true;
    this.status.textContent = text;
  }

  setCoins(mine: number, left: number, total: number) {
    this.coins.textContent = `Coins: ${mine} · ${left} left of ${total}`;
  }

  /** Large, over the game; an empty text takes it away. */
  announce(text: string) {
    this.announcement.textContent = text;
    this.announcement.hidden = text === '';
  }

  private async copyRoomCode() {
    if (!this.roomCode) return;
    const copied = await copyText(this.roomCode);
    this.copyButton.textContent = copied ? 'Copied!' : 'Could not copy';
    clearTimeout(this.copyNoticeTimer);
    this.copyNoticeTimer = window.setTimeout(() => (this.copyButton.textContent = COPY_LABEL), COPY_NOTICE_MS);
  }
}
