import './style.css';
import { Settings } from './settings/Settings.ts';
import { showNight } from './ui/night.ts';
import { IS_TOUCH } from './ui/touch.ts';
import { fitToScreen, preventPageZoom } from './ui/viewport.ts';
import { translatePage } from './i18n/page.ts';
import { Game } from './Game.ts';
import { Hud } from './ui/Hud.ts';
import { Menu } from './ui/Menu.ts';
import { byId } from './ui/dom.ts';

async function main() {
  document.body.classList.toggle('touch', IS_TOUCH);
  // At once: the game, which follows the settings, takes a while to load.
  showNight(new Settings().values.night);
  translatePage();
  preventPageZoom();
  for (const id of ['hud', 'menu', 'kiosk', 'pause']) fitToScreen(byId(id));
  let game: Game;
  const menu = new Menu((network, options) => game.start(network, options));
  try {
    game = await Game.load(byId('app'), new Hud());
    menu.ready();
  } catch (error) {
    console.error(error);
    menu.fail();
  }
}

void main();
