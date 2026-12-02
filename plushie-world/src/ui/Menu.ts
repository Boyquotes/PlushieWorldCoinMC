import { DEBUG_COIN_COUNT, DEFAULT_COIN_COUNT, MAX_COIN_COUNT, normalizeCoinCount } from '../../shared/CoinRound.ts';
import { MAX_NAME_LENGTH, normalizeName } from '../../shared/protocol.ts';
import type { GameOptions } from '../GameOptions.ts';
import { NetworkManager } from '../network/NetworkManager.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { byId } from './dom.ts';

/** The first screen: choose a name, the coins, and whether to debug, then play alone, create a room, or join one. */
export class Menu {
  private readonly root = byId('menu');
  private readonly message = byId('menu-message');
  private readonly name = byId<HTMLInputElement>('menu-name');
  private readonly coinCount = byId<HTMLInputElement>('menu-coins');
  private readonly debug = byId<HTMLInputElement>('menu-debug');
  private coinCountBeforeDebug = '';
  private readonly code = byId<HTMLInputElement>('menu-code');
  private readonly controls = byId<HTMLFieldSetElement>('menu-controls');

  /** `onPlay`: the room entered, or null to play alone. */
  constructor(onPlay: (network: NetworkManager | null, options: GameOptions) => void) {
    this.name.maxLength = MAX_NAME_LENGTH;
    this.name.value = loadPreference('name');
    this.coinCount.max = String(MAX_COIN_COUNT);
    this.coinCount.value = String(DEFAULT_COIN_COUNT);
    this.debug.addEventListener('change', () => this.setDebugCoins());
    this.setDebugCoins();

    const play = async (enterRoom?: (network: NetworkManager, options: GameOptions) => Promise<void>) => {
      const options = this.readOptions();
      savePreference('name', options.name);
      this.controls.disabled = true;
      this.message.textContent = '';
      try {
        const network = enterRoom ? new NetworkManager() : null;
        if (network) await enterRoom?.(network, options);
        this.root.hidden = true;
        onPlay(network, options);
      } catch (error) {
        this.message.textContent = error instanceof Error ? error.message : String(error);
        this.controls.disabled = false;
      }
    };

    byId('menu-solo').addEventListener('click', () => play());
    byId('menu-create').addEventListener('click', () =>
      play((network, { name, coinCount }) => network.createRoom(name, coinCount))
    );
    byId('menu-join').addEventListener('submit', (event) => {
      event.preventDefault();
      void play((network, { name }) => network.joinRoom(this.code.value, name));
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

  /** Few coins with Debug ticked; unticked, the number there was before. */
  private setDebugCoins() {
    if (this.debug.checked) {
      this.coinCountBeforeDebug = this.coinCount.value;
      this.coinCount.value = String(DEBUG_COIN_COUNT);
    } else {
      this.coinCount.value = this.coinCountBeforeDebug;
    }
  }

  private readOptions(): GameOptions {
    return {
      name: normalizeName(this.name.value),
      coinCount: normalizeCoinCount(this.coinCount.valueAsNumber),
      debug: this.debug.checked,
    };
  }
}
