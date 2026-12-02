import type * as THREE from 'three';
import { loadLinks } from '../market/links.ts';
import { loadLogo } from '../market/logos.ts';
import { PriceFeed } from '../market/PriceFeed.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CoinLogo } from './CoinLogo.ts';
import { rankPoleOf, type PriceBoxBlock } from './layout.ts';
import { LinkPanel } from './LinkPanel.ts';
import { PriceBox } from './PriceBox.ts';
import { RankPole } from './RankPole.ts';

/** All about one coin: the box with its price, the panel with its links, the pole with its rank, and its logo. */
export class CoinStand {
  readonly linkPanel: LinkPanel;
  private readonly logo: CoinLogo;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, block: PriceBoxBlock) {
    const { symbol, linksFacing } = block;
    const priceBox = new PriceBox(scene, physics, symbol, block);
    const rankPole = new RankPole(scene, physics, rankPoleOf(block));
    const linkPanel = new LinkPanel(scene, block, linksFacing);
    const logo = new CoinLogo(scene, block);
    this.linkPanel = linkPanel;
    this.logo = logo;

    new PriceFeed(symbol, (price) => {
      priceBox.show(price);
      // The last rank stays: it hardly ever changes.
      if (price) rankPole.show(price.rank);
    }).start();
    void loadLinks(symbol).then((links) => linkPanel.show(links));
    void loadLogo(symbol).then((texture) => logo.show(texture));
  }

  update(deltaTime: number) {
    this.logo.update(deltaTime);
  }
}
