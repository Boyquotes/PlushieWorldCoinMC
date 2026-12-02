import * as THREE from 'three';
import { IS_TOUCH } from '../ui/touch.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { BLOCKS, CIRCLE_RADIUS, TREES, WORLD_SIZE, type Block } from './layout.ts';

const SKY = 0xaedcf5;
const GRASS = 0x8fc46b;
const CIRCLE = 0xe9dcc0;
const CIRCLE_EDGE = 0xf5b301;
const HEDGE = 0x5f9a4b;
const TRUNK = 0x8a5a3b;
const LEAVES = 0x4f9a4f;

const GROUND_THICKNESS = 1;
const CIRCLE_LIFT = 0.02;
const CIRCLE_EDGE_WIDTH = 0.35;
const CIRCLE_SEGMENTS = 48;
const HEDGE_HEIGHT = 1.2;
const HEDGE_THICKNESS = 1;
/** The hedge is solid far above its top, so that nobody jumps or flies over it. */
const BARRIER_HEIGHT = 60;
const TRUNK_HEIGHT = 2;
const TRUNK_WIDTH = 0.8;

/** The ground, the hedge around it, the blocks, and the trees: drawn in `scene` and solid in `physics`. */
export function buildWorld(scene: THREE.Scene, physics: PhysicsSystem) {
  addSky(scene);
  addGround(scene, physics);
  addCircle(scene);
  addHedge(scene, physics);
  for (const block of BLOCKS) addSolidBox(scene, physics, block);
  addTrees(scene, physics);
}

function addSky(scene: THREE.Scene) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 50, 130);
  scene.add(new THREE.HemisphereLight(0xffffff, GRASS, 1.6));

  const sun = new THREE.DirectionalLight(0xfff3dc, 2);
  sun.position.set(25, 45, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(IS_TOUCH ? 1024 : 2048);
  sun.shadow.normalBias = 0.05;
  const reach = WORLD_SIZE * 0.6;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 130 });
  scene.add(sun);
}

function addGround(scene: THREE.Scene, physics: PhysicsSystem) {
  addSolidBox(scene, physics, {
    position: [0, -GROUND_THICKNESS / 2, 0],
    size: [WORLD_SIZE, GROUND_THICKNESS, WORLD_SIZE],
    color: GRASS,
  });
}

/** Drawn on the ground, just above it. */
function addCircle(scene: THREE.Scene) {
  const add = (geometry: THREE.BufferGeometry, color: number) => {
    const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }));
    mesh.position.y = CIRCLE_LIFT;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const inside = CIRCLE_RADIUS - CIRCLE_EDGE_WIDTH;
  add(new THREE.CircleGeometry(inside, CIRCLE_SEGMENTS), CIRCLE);
  add(new THREE.RingGeometry(inside, CIRCLE_RADIUS, CIRCLE_SEGMENTS), CIRCLE_EDGE);
}

function addHedge(scene: THREE.Scene, physics: PhysicsSystem) {
  const offset = (WORLD_SIZE - HEDGE_THICKNESS) / 2;
  for (const side of [-1, 1]) {
    const alongX = { x: 0, z: side * offset, width: WORLD_SIZE, depth: HEDGE_THICKNESS };
    const alongZ = { x: side * offset, z: 0, width: HEDGE_THICKNESS, depth: WORLD_SIZE - 2 * HEDGE_THICKNESS };
    for (const { x, z, width, depth } of [alongX, alongZ]) {
      addBox(scene, { position: [x, HEDGE_HEIGHT / 2, z], size: [width, HEDGE_HEIGHT, depth], color: HEDGE });
      physics.addFixedBox(
        { x, y: BARRIER_HEIGHT / 2, z },
        { x: width, y: BARRIER_HEIGHT, z: depth }
      );
    }
  }
}

function addSolidBox(scene: THREE.Scene, physics: PhysicsSystem, block: Block) {
  const mesh = addBox(scene, block);
  physics.addFixedBox(mesh.position, new THREE.Vector3(...block.size), mesh.quaternion);
}

function addBox(scene: THREE.Scene, { position, size, color, tilt = 0 }: Block): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(...position);
  mesh.rotation.x = tilt;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/** All the trees in two draw calls: their trunks, and their leaves. */
function addTrees(scene: THREE.Scene, physics: PhysicsSystem) {
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.3, 0.4, TRUNK_HEIGHT, 6).translate(0, TRUNK_HEIGHT / 2, 0),
    new THREE.MeshLambertMaterial({ color: TRUNK, flatShading: true }),
    TREES.length
  );
  const leaves = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.7, 0).translate(0, TRUNK_HEIGHT + 1.1, 0),
    new THREE.MeshLambertMaterial({ color: LEAVES, flatShading: true }),
    TREES.length
  );
  TREES.forEach(({ x, z, scale }, index) => {
    const matrix = new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(x, 0, z);
    trunks.setMatrixAt(index, matrix);
    leaves.setMatrixAt(index, matrix);
    const height = TRUNK_HEIGHT * scale;
    physics.addFixedBox(
      { x, y: height / 2, z },
      { x: TRUNK_WIDTH * scale, y: height, z: TRUNK_WIDTH * scale }
    );
  });
  for (const mesh of [trunks, leaves]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
