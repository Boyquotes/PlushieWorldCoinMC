import { DEBUG_COIN_COUNT, DEFAULT_COIN_COUNT, MAX_COIN_COUNT, normalizeCoinCount } from '../../shared/CoinRound.ts';
import { MAX_NAME_LENGTH, normalizeName } from '../../shared/protocol.ts';
import type { GameOptions } from '../GameOptions.ts';
import { language } from '../i18n/language.ts';
import type { Messages } from '../i18n/Messages.ts';
import { fillLanguageSelect } from '../i18n/page.ts';
import { NetworkManager, RoomError } from '../network/NetworkManager.ts';
import { keyboardControls, touchControls } from '../pause/controls.ts';
import { loadPreference, savePreference } from '../preferences.ts';
import { byId } from './dom.ts';
import { IS_TOUCH } from './touch.ts';

/** The first screen: choose a name, the coins, and whether to debug, then play alone, or open Multiplayer to create a room or join one. */
export class Menu {
  private readonly root = byId('menu');
  private readonly message = byId('menu-message');
  /** What the message says, whatever the language. */
  private say: (messages: Messages) => string = ({ loading }) => loading;
  private readonly name = byId<HTMLInputElement>('menu-name');
  private readonly coinCount = byId<HTMLInputElement>('menu-coins');
  private readonly debug = byId<HTMLInputElement>('menu-debug');
  private coinCountBeforeDebug = '';
  private readonly code = byId<HTMLInputElement>('menu-code');
  private readonly controls = byId<HTMLFieldSetElement>('menu-controls');

  /** `onPlay`: the room entered, or null to play alone. */
  constructor(onPlay: (network: NetworkManager | null, options: GameOptions) => void) {
    fillLanguageSelect(byId<HTMLSelectElement>('menu-language'));
    language.follow(({ messages }) => {
      this.message.textContent = this.say(messages);
      this.showControls(messages);
    });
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
      this.show(() => '');
      try {
        const network = enterRoom ? new NetworkManager() : null;
        if (network) await enterRoom?.(network, options);
        this.root.hidden = true;
        onPlay(network, options);
      } catch (error) {
        if (error instanceof RoomError) this.show((messages) => error.textIn(messages));
        else this.show(() => (error instanceof Error ? error.message : String(error)));
        this.controls.disabled = false;
      }
    };

    byId('menu-solo').addEventListener('click', () => play());
    const multiplayer = byId<HTMLButtonElement>('menu-multiplayer');
    const rooms = byId('menu-rooms');
    multiplayer.addEventListener('click', () => {
      rooms.hidden = !rooms.hidden;
      multiplayer.setAttribute('aria-expanded', String(!rooms.hidden));
    });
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
    this.show(() => '');
    this.controls.disabled = false;
  }

  /** It could not load. */
  fail() {
    this.show(({ loadFailed }) => loadFailed);
  }

  private show(textIn: (messages: Messages) => string) {
    this.say = textIn;
    this.message.textContent = textIn(language.messages);
  }

  /** The player's own device's. */
  private showControls(messages: Messages) {
    const controls = (IS_TOUCH ? touchControls : keyboardControls)(messages);
    const rows = controls.map(([input, action]) => {
      const row = document.createElement('span');
      const name = document.createElement('b');
      name.textContent = input;
      row.append(name, ` ${action}`);
      return row;
    });
    byId('menu-keys').replaceChildren(...rows);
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
