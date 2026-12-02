import type * as THREE from 'three';

/** A button of a panel of the world: it opens a page, or does something here. */
export interface Press {
  label: string;
  url?: string;
  run?: () => void;
}

/** A panel with buttons that players aim at and press. */
export interface Pressable {
  readonly mesh: THREE.Mesh;
  /** The button a ray meets there. */
  pressAt(hit: THREE.Intersection): Press | null;
  /** Shows which button a click would press. */
  setAimed(press: Press | null): void;
}
