import * as THREE from 'three';

const CLOUD_COUNT = 70;
/** From the middle of the world: over the players, and far around. */
const NEAREST = 15;
const FARTHEST = 200;
/** The farther ones are lower, to be seen above the hedge. */
const HIGHEST = 78;
const LOWEST = 34;
const HEIGHT_SPREAD = 8;
const MIN_SIZE = 4.5;
const MAX_SIZE = 8.5;
/** All of them turn around the world, this many radians a second. */
const DRIFT_SPEED = 0.004;
/** From a cloud to the next, as a share of a turn: they end evenly spread. */
const GOLDEN_TURN = 0.618034;
/** How dark the underside is, next to the top. */
const UNDERSIDE = 0.8;

/** A cloud's puffs, its widest being 1. */
const PUFFS: readonly { at: THREE.Vector3Tuple; size: number }[] = [
  { at: [0, 0, 0], size: 1 },
  { at: [1.15, -0.15, 0.15], size: 0.75 },
  { at: [-1.2, -0.1, -0.1], size: 0.8 },
  { at: [2, -0.3, 0], size: 0.45 },
  { at: [-2, -0.3, 0.1], size: 0.5 },
  { at: [0.2, -0.15, 0.75], size: 0.7 },
];

/** Low poly clouds, all drawn at once, that grow when there are to be more. They need no light. */
export class Clouds {
  readonly object: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly places = Array.from({ length: CLOUD_COUNT }, (_, index) => placeOf(index));
  private amount = -1;

  constructor() {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.object = new THREE.InstancedMesh(createCloud(), material, CLOUD_COUNT);
    // They are all around.
    this.object.frustumCulled = false;
  }

  /** `amount`: from 0 (none) to 1 (all). */
  show(amount: number, color: THREE.Color) {
    this.object.material.color.copy(color);
    this.object.visible = amount > 0;
    if (amount === this.amount) return;
    this.amount = amount;
    const matrix = new THREE.Matrix4();
    this.places.forEach(({ position, turn, size }, index) => {
      // One after the other: those not there yet have no size.
      const grown = size * THREE.MathUtils.clamp(amount * CLOUD_COUNT - index, 0, 1);
      matrix.makeRotationY(turn).scale(new THREE.Vector3(grown, grown * 0.7, grown)).setPosition(position);
      this.object.setMatrixAt(index, matrix);
    });
    this.object.instanceMatrix.needsUpdate = true;
  }

  update(deltaTime: number) {
    this.object.rotation.y += DRIFT_SPEED * deltaTime;
  }
}

/** The same for all players, and evenly spread whatever their number. */
function placeOf(index: number) {
  const random = (seed: number) => THREE.MathUtils.euclideanModulo(Math.sin((index + 1) * seed) * 43758.5453, 1);
  const angle = 2 * Math.PI * index * GOLDEN_TURN;
  const away = Math.sqrt(random(12.9898));
  const distance = THREE.MathUtils.lerp(NEAREST, FARTHEST, away);
  const height = THREE.MathUtils.lerp(HIGHEST, LOWEST, away) + HEIGHT_SPREAD * (random(78.233) - 0.5);
  return {
    position: new THREE.Vector3(distance * Math.sin(angle), height, distance * Math.cos(angle)),
    turn: 2 * Math.PI * random(37.719),
    size: THREE.MathUtils.lerp(MIN_SIZE, MAX_SIZE, random(93.989)),
  };
}

/** Its puffs in one, each face as light as it is turned upward. */
function createCloud(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const normal = new THREE.Vector3();
  for (const { at, size } of PUFFS) {
    const puff = new THREE.IcosahedronGeometry(size, 1).translate(...at);
    const points = puff.getAttribute('position');
    const corners = [0, 1, 2].map(() => new THREE.Vector3());
    for (let first = 0; first < points.count; first += 3) {
      corners.forEach((corner, index) => corner.fromBufferAttribute(points, first + index));
      THREE.Triangle.getNormal(corners[0], corners[1], corners[2], normal);
      const shade = THREE.MathUtils.lerp(UNDERSIDE, 1, (normal.y + 1) / 2);
      for (const corner of corners) {
        positions.push(...corner);
        colors.push(shade, shade, shade);
      }
    }
    puff.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}
