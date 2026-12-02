import { NetworkManager } from '../network/NetworkManager.ts';
import { byId } from './dom.ts';

/** The first screen: play alone, create a room, or join one. */
export class Menu {
  private readonly root = byId('menu');
  private readonly message = byId('menu-message');
  private readonly code = byId<HTMLInputElement>('menu-code');
  private readonly controls = byId<HTMLFieldSetElement>('menu-controls');

  /** `onPlay`: the room entered, or null to play alone. */
  constructor(onPlay: (network: NetworkManager | null) => void) {
    const play = async (enterRoom?: (network: NetworkManager) => Promise<void>) => {
      this.controls.disabled = true;
      this.message.textContent = '';
      try {
        const network = enterRoom ? new NetworkManager() : null;
        if (network) await enterRoom?.(network);
        this.root.hidden = true;
        onPlay(network);
      } catch (error) {
        this.message.textContent = error instanceof Error ? error.message : String(error);
        this.controls.disabled = false;
      }
    };

    byId('menu-solo').addEventListener('click', () => play());
    byId('menu-create').addEventListener('click', () => play((network) => network.createRoom()));
    byId('menu-join').addEventListener('submit', (event) => {
      event.preventDefault();
      void play((network) => network.joinRoom(this.code.value));
    });
  }

  /** The game is loaded: the buttons work. */
  ready() {
    this.message.textContent = '';
    this.controls.disabled = false;
  }

  fail(message: string) {
    this.message.textContent = message;
  }
}
