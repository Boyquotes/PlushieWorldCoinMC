import * as THREE from 'three';
import type { Link } from '../market/links.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { LINK_PANEL, type LinkPanel } from './LinkPanel.ts';

/** Links farther than this from the player cannot be pressed. */
const REACH = 12;
/** The board stands a little out of its box, whose surface must not hide it. */
const SURFACE_MARGIN = 0.2;

/** Finds the link the player aims at. */
export class LinkPicker {
  private readonly panels: readonly LinkPanel[];
  private readonly physics: PhysicsSystem;
  /** The stand in the circle, often a copy of another. */
  private circleStand: { object: THREE.Object3D; panel: LinkPanel } | null = null;

  constructor(panels: readonly LinkPanel[], physics: PhysicsSystem) {
    this.panels = panels;
    this.physics = physics;
  }

  /** The links of this stand work too, and it hides those behind it. */
  setCircleStand(stand: { object: THREE.Object3D; panel: LinkPanel } | null) {
    this.circleStand = stand;
  }

  /** Also lights up its button. */
  pick(raycaster: THREE.Raycaster, player: THREE.Vector3): Link | null {
    const found = this.find(raycaster, player);
    const panels = this.circleStand ? [...this.panels, this.circleStand.panel] : this.panels;
    for (const panel of panels) panel.setAimed(panel === found?.panel ? found.link : null);
    return found?.link ?? null;
  }

  private find(raycaster: THREE.Raycaster, player: THREE.Vector3) {
    const targets: THREE.Object3D[] = this.panels.map(({ mesh }) => mesh);
    if (this.circleStand) targets.push(this.circleStand.object);
    const [hit] = raycaster.intersectObjects(targets);
    if (!hit || hit.point.distanceTo(player) > REACH || this.isHidden(raycaster.ray, hit.distance)) return null;
    const inCircle = hit.object.name === LINK_PANEL ? this.circleStand?.panel : undefined;
    const panel = this.panels.find(({ mesh }) => mesh === hit.object) ?? inCircle;
    const link = panel?.linkAt(hit);
    return panel && link ? { panel, link } : null;
  }

  /** Something solid stands before that distance along the ray. */
  private isHidden({ origin, direction }: THREE.Ray, distance: number): boolean {
    return this.physics.raycastWorld(origin, direction, distance - SURFACE_MARGIN) !== null;
  }
}
