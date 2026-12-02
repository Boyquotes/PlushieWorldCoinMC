import * as THREE from 'three';
import type { Block } from './layout.ts';

const SIZE = 1.8;
/** From the top of the box to the bottom of the logo, at its lowest. */
const GAP = 0.5;
/** It goes up and down by this much, this many times a second. */
const SWAY = 0.2;
const SWAYS_PER_SECOND = 0.35;

/** A coin's logo, floating over its box and facing whoever looks. */
export class CoinLogo {
  private readonly sprite = new THREE.Sprite();
  private readonly middle: number;
  private time = 0;

  constructor(parent: THREE.Object3D, { position, size }: Block) {
    this.middle = position[1] + size[1] / 2 + GAP + SWAY + SIZE / 2;
    this.sprite.position.set(position[0], this.middle, position[2]);
    this.sprite.scale.set(SIZE, SIZE, 1);
    this.sprite.material.visible = false;
    parent.add(this.sprite);
  }

  /** Nothing floats there until then. */
  show(texture: THREE.Texture) {
    this.sprite.material.map = texture;
    this.sprite.material.needsUpdate = true;
    this.sprite.material.visible = true;
  }

  update(deltaTime: number) {
    this.time += deltaTime;
    this.sprite.position.y = this.middle + SWAY * Math.sin(2 * Math.PI * SWAYS_PER_SECOND * this.time);
  }
}
