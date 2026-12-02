import { copyText } from './clipboard.ts';
import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const COPY_KEY = 'c';
/** How long the copy button says whether it worked. */
const COPY_NOTICE_MS = 1500;

export interface HudText {
  status: string;
  coins: string;
  /** Empty for none. */
  announcement: string;
}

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
    this.labelCopyButton();
    bindHudButton(this.copyButton, COPY_KEY, () => void this.copyRoomCode());
  }

  /** For those who cannot see the screen (in VR). */
  get text(): HudText {
    const textOf = (element: HTMLElement) => element.textContent ?? '';
    return { status: textOf(this.status), coins: textOf(this.coins), announcement: textOf(this.announcement) };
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

  /** Whether a click would press something. */
  setAimed(aimed: boolean) {
    this.crosshair.classList.toggle('aimed', aimed);
  }

  /** Large, over the game; an empty text takes it away. */
  announce(text: string) {
    this.announcement.textContent = text;
    this.announcement.hidden = text === '';
  }

  private labelCopyButton() {
    labelHudButton(this.copyButton, 'Copy code', '(C)', '📋');
  }

  private async copyRoomCode() {
    if (!this.roomCode) return;
    const copied = await copyText(this.roomCode);
    labelHudButton(this.copyButton, copied ? 'Copied!' : 'Could not copy', '');
    clearTimeout(this.copyNoticeTimer);
    this.copyNoticeTimer = window.setTimeout(() => this.labelCopyButton(), COPY_NOTICE_MS);
  }
}
