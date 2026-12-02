import './style.css';
import { IS_TOUCH } from './ui/touch.ts';
import { fitToScreen, preventPageZoom } from './ui/viewport.ts';
import { Game } from './Game.ts';
import { Hud } from './ui/Hud.ts';
import { Menu } from './ui/Menu.ts';
import { byId } from './ui/dom.ts';

async function main() {
  document.body.classList.toggle('touch', IS_TOUCH);
  preventPageZoom();
  for (const id of ['hud', 'menu', 'kiosk', 'pause']) fitToScreen(byId(id));
  let game: Game;
  const menu = new Menu((network, options) => game.start(network, options));
  try {
    game = await Game.load(byId('app'), new Hud());
    menu.ready();
  } catch (error) {
    console.error(error);
    menu.fail('The game could not load. Please reload the page.');
  }
}

void main();
