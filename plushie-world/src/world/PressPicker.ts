import * as THREE from 'three';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { LINK_PANEL } from './LinkPanel.ts';
import type { Press, Pressable } from './Pressable.ts';

/** Buttons farther than this from the player cannot be pressed. */
const REACH = 12;
/** The board stands a little out of its box, whose surface must not hide it. */
const SURFACE_MARGIN = 0.2;

/** Finds the button the player aims at, on the panels of the world. */
export class PressPicker {
  private readonly panels: Pressable[];
  private readonly physics: PhysicsSystem;
  /** The stand in the circle, often a copy of another. */
  private circleStand: { object: THREE.Object3D; panel: Pressable } | null = null;

  constructor(panels: readonly Pressable[], physics: PhysicsSystem) {
    this.panels = [...panels];
    this.physics = physics;
  }

  add(panel: Pressable) {
    this.panels.push(panel);
  }

  /** The links of this stand work too, and it hides those behind it. */
  setCircleStand(stand: { object: THREE.Object3D; panel: Pressable } | null) {
    this.circleStand = stand;
  }

  /** Also lights it up. */
  pick(raycaster: THREE.Raycaster, player: THREE.Vector3): Press | null {
    const found = this.find(raycaster, player);
    const panels = this.circleStand ? [...this.panels, this.circleStand.panel] : this.panels;
    for (const panel of panels) panel.setAimed(panel === found?.panel ? found.press : null);
    return found?.press ?? null;
  }

  private find(raycaster: THREE.Raycaster, player: THREE.Vector3) {
    const targets: THREE.Object3D[] = this.panels.map(({ mesh }) => mesh);
    if (this.circleStand) targets.push(this.circleStand.object);
    const [hit] = raycaster.intersectObjects(targets);
    if (!hit || hit.point.distanceTo(player) > REACH || this.isHidden(raycaster.ray, hit.distance)) return null;
    const inCircle = hit.object.name === LINK_PANEL ? this.circleStand?.panel : undefined;
    const panel = this.panels.find(({ mesh }) => mesh === hit.object) ?? inCircle;
    const press = panel?.pressAt(hit);
    return panel && press ? { panel, press } : null;
  }

  /** Something solid stands before that distance along the ray. */
  private isHidden({ origin, direction }: THREE.Ray, distance: number): boolean {
    return this.physics.raycastWorld(origin, direction, distance - SURFACE_MARGIN) !== null;
  }
}
