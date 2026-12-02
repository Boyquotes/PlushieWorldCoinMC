import './style.css';
import { Game } from './Game.ts';
import { Hud } from './ui/Hud.ts';
import { Menu } from './ui/Menu.ts';
import { byId } from './ui/dom.ts';

async function main() {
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
