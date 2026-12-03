import * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { loadLinks } from '../market/links.ts';
import { loadLogo } from '../market/logos.ts';
import { followPrice, type Price } from '../market/prices.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CoinLogo } from './CoinLogo.ts';
import { rankPoleOf, type PriceBoxBlock } from './layout.ts';
import { LinkPanel } from './LinkPanel.ts';
import { PriceBox } from './PriceBox.ts';
import { RankPole } from './RankPole.ts';

/** All about one coin: the box with its price, the panel with its links, the pole with its rank, and its logo. */
export class CoinStand {
  readonly block: PriceBoxBlock;
  /** All that is drawn of it. */
  readonly object = new THREE.Group();
  readonly linkPanel: LinkPanel;
  private readonly logo: CoinLogo;
  private readonly life = new AbortController();

  /** Without `physics`, it is only drawn. */
  constructor(physics: PhysicsSystem | null, block: PriceBoxBlock) {
    const { id, symbol, linksFacing } = block;
    const { object } = this;
    const { signal } = this.life;
    this.block = block;
    const priceBox = new PriceBox(object, physics, symbol, block);
    const rankPole = new RankPole(object, physics, rankPoleOf(block));
    const linkPanel = new LinkPanel(object, block, linksFacing);
    const logo = new CoinLogo(object, block);
    this.linkPanel = linkPanel;
    this.logo = logo;

    const showPrice = (price: Price | null) => {
      priceBox.show(price);
      // The last rank stays: it hardly ever changes.
      if (price) rankPole.show(price.rank);
    };
    const redraw = () => [priceBox, rankPole, linkPanel].forEach((part) => part.redraw());
    language.follow(redraw, signal);
    followPrice(id, showPrice, signal);
    void loadLinks(id, signal).then((links) => links && linkPanel.show(links));
    void loadLogo(id, signal).then((texture) => texture && logo.show(texture));
  }

  update(deltaTime: number) {
    this.logo.update(deltaTime);
  }

  /** It is no longer seen: nothing more is asked for it, and the graphics memory it took is freed. */
  dispose() {
    this.life.abort();
    this.object.removeFromParent();
    this.object.traverse((object) => {
      if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Sprite)) return;
      if (object instanceof THREE.Mesh) object.geometry.dispose();
      for (const material of [object.material].flat()) {
        material.map?.dispose();
        material.dispose();
      }
    });
  }
}
