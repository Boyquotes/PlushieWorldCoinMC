import * as THREE from 'three';
import type { Link } from '../market/links.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { LINK_PANEL, type LinkPanel } from './LinkPanel.ts';

/** Links farther than this from the player cannot be pressed. */
const REACH = 12;
/** The board stands a little out of its box, whose surface must not hide it. */
const SURFACE_MARGIN = 0.2;

/** Finds the link the player aims at, with the mouse's pointer or the middle of the screen. */
export class LinkPicker {
  private readonly panels: readonly LinkPanel[];
  private readonly physics: PhysicsSystem;
  /** A copy of a panel's stand. */
  private clone: { object: THREE.Object3D; panel: LinkPanel } | null = null;
  private readonly raycaster = new THREE.Raycaster();

  constructor(panels: readonly LinkPanel[], physics: PhysicsSystem) {
    this.panels = panels;
    this.physics = physics;
  }

  /** The links of this copy of a stand work too, and it hides those behind it. */
  setClone(clone: { object: THREE.Object3D; panel: LinkPanel } | null) {
    this.clone = clone;
  }

  /** Also lights up its button. `pointer`: on the screen, from -1 to 1. */
  pick(pointer: THREE.Vector2, camera: THREE.Camera, player: THREE.Vector3): Link | null {
    const found = this.find(pointer, camera, player);
    for (const panel of this.panels) panel.setAimed(panel === found?.panel ? found.link : null);
    return found?.link ?? null;
  }

  private find(pointer: THREE.Vector2, camera: THREE.Camera, player: THREE.Vector3) {
    this.raycaster.setFromCamera(pointer, camera);
    this.raycaster.camera = camera;
    const targets: THREE.Object3D[] = this.panels.map(({ mesh }) => mesh);
    if (this.clone) targets.push(this.clone.object);
    const [hit] = this.raycaster.intersectObjects(targets);
    if (!hit || hit.point.distanceTo(player) > REACH || this.isHidden(hit.distance)) return null;
    const inClone = hit.object.name === LINK_PANEL ? this.clone?.panel : undefined;
    const panel = this.panels.find(({ mesh }) => mesh === hit.object) ?? inClone;
    const link = panel?.linkAt(hit);
    return panel && link ? { panel, link } : null;
  }

  /** Something solid stands before that distance along the ray. */
  private isHidden(distance: number): boolean {
    const { origin, direction } = this.raycaster.ray;
    return this.physics.raycastWorld(origin, direction, distance - SURFACE_MARGIN) !== null;
  }
}
