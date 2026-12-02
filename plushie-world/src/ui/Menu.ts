import { MAX_NAME_LENGTH, normalizeName } from '../../shared/protocol.ts';
import { NetworkManager } from '../network/NetworkManager.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { byId } from './dom.ts';

/** The first screen: choose a name, then play alone, create a room, or join one. */
export class Menu {
  private readonly root = byId('menu');
  private readonly message = byId('menu-message');
  private readonly name = byId<HTMLInputElement>('menu-name');
  private readonly code = byId<HTMLInputElement>('menu-code');
  private readonly controls = byId<HTMLFieldSetElement>('menu-controls');

  /** `onPlay`: the room entered, or null to play alone; and the name chosen, or empty. */
  constructor(onPlay: (network: NetworkManager | null, name: string) => void) {
    this.name.maxLength = MAX_NAME_LENGTH;
    this.name.value = loadPreference('name');

    const play = async (enterRoom?: (network: NetworkManager, name: string) => Promise<void>) => {
      const name = normalizeName(this.name.value);
      savePreference('name', name);
      this.controls.disabled = true;
      this.message.textContent = '';
      try {
        const network = enterRoom ? new NetworkManager() : null;
        if (network) await enterRoom?.(network, name);
        this.root.hidden = true;
        onPlay(network, name);
      } catch (error) {
        this.message.textContent = error instanceof Error ? error.message : String(error);
        this.controls.disabled = false;
      }
    };

    byId('menu-solo').addEventListener('click', () => play());
    byId('menu-create').addEventListener('click', () => play((network, name) => network.createRoom(name)));
    byId('menu-join').addEventListener('submit', (event) => {
      event.preventDefault();
      void play((network, name) => network.joinRoom(this.code.value, name));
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
