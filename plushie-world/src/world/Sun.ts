import * as THREE from 'three';

const RADIUS = 13;
export const SUN_COLOR = 0xffd84d;
const RAY_COLOR = 0xffc22e;
const RAY_COUNT = 12;
const RAY_GAP = 2.5;
const RAY_LENGTH = 7;
const RAY_WIDTH = 4.4;
/** Radians a second. */
const TURN_SPEED = 0.12;

/** A cartoon sun: a ball, and rays that turn slowly around it. */
export class Sun {
  readonly object = new THREE.Group();
  private readonly rays: THREE.Mesh;

  /** Seen from the middle of the world. */
  constructor(position: THREE.Vector3) {
    const flat = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false, side: THREE.DoubleSide });
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS, 3), flat(SUN_COLOR));
    this.rays = new THREE.Mesh(createRays(), flat(RAY_COLOR));
    this.object.add(ball, this.rays);
    this.object.position.copy(position);
    this.object.lookAt(0, 0, 0);
  }

  /** `size`: from 0 (none) to 1. */
  show(size: number) {
    this.object.visible = size > 0;
    if (size > 0) this.object.scale.setScalar(size);
  }

  update(deltaTime: number) {
    this.rays.rotation.z += TURN_SPEED * deltaTime;
  }
}

/** Triangles in a ring. */
function createRays(): THREE.BufferGeometry {
  const positions: number[] = [];
  const base = RADIUS + RAY_GAP;
  const point = (angle: number, x: number, y: number) => {
    const turned = new THREE.Vector3(x, y, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), angle);
    positions.push(...turned);
  };
  for (let i = 0; i < RAY_COUNT; i++) {
    const angle = (2 * Math.PI * i) / RAY_COUNT;
    point(angle, base, -RAY_WIDTH / 2);
    point(angle, base + RAY_LENGTH, 0);
    point(angle, base, RAY_WIDTH / 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}
