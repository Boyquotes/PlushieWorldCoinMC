import { language } from '../i18n/language.ts';
import { byId } from './dom.ts';
import { bindHudButton, labelHudButton } from './hudButton.ts';

const FULLSCREEN_KEY = 'p';

/** Safari's own names, on iPads. */
interface SafariDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
}
interface SafariElement extends HTMLElement {
  webkitRequestFullscreen?: () => void;
}

const page = document as SafariDocument;
const root = document.documentElement as SafariElement;

/** Full screen on and off: in the game, and in the pause menu. iPhones cannot: the pause menu says what to do there. */
export class FullscreenButton {
  private readonly button = byId<HTMLButtonElement>('hud-fullscreen');
  private readonly pauseButton = byId<HTMLButtonElement>('pause-fullscreen');

  constructor() {
    const canDo = Boolean(root.requestFullscreen ?? root.webkitRequestFullscreen);
    const isInstalled = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    this.button.hidden = this.pauseButton.hidden = !canDo || isInstalled;
    byId('pause-fullscreen-help').hidden = canDo || isInstalled;
    bindHudButton(this.button, FULLSCREEN_KEY, () => this.toggle());
    this.pauseButton.addEventListener('click', () => this.toggle());
    for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, () => this.label());
    language.follow(() => this.label());
  }

  private get isFull(): boolean {
    return Boolean(page.fullscreenElement ?? page.webkitFullscreenElement);
  }

  private toggle() {
    if (this.isFull) {
      if (page.exitFullscreen) void page.exitFullscreen();
      else page.webkitExitFullscreen?.();
    } else if (root.requestFullscreen) {
      // Refused, for example, by a page that shows the game inside it.
      root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    } else {
      root.webkitRequestFullscreen?.();
    }
  }

  private label() {
    const label = this.isFull ? language.messages.leaveFullScreen : language.messages.fullScreen;
    labelHudButton(this.button, label, '(P)', '⛶');
    this.pauseButton.textContent = `⛶ ${label}`;
  }
}
