import * as THREE from 'three';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { BLOCKS, CIRCLE_RADIUS, FORECOURT, GATE_WIDTH, TREES, WORLD_SIZE, type Block } from './layout.ts';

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

/** The ground, the hedge around it, the blocks, and the trees: drawn in `scene` and solid in `physics`. Returns the ground's material. */
export function buildWorld(scene: THREE.Scene, physics: PhysicsSystem): THREE.MeshLambertMaterial {
  const ground = addGround(scene, physics);
  addCircle(scene);
  addHedge(scene, physics);
  for (const block of BLOCKS) addSolidBox(scene, physics, block);
  addTrees(scene, physics);
  return ground;
}

/** The world's, and the forecourt's: as one. */
function addGround(scene: THREE.Scene, physics: PhysicsSystem): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: GRASS });
  const grounds = [
    { z: 0, width: WORLD_SIZE, depth: WORLD_SIZE },
    { z: (WORLD_SIZE + FORECOURT.depth) / 2, width: FORECOURT.width, depth: FORECOURT.depth },
  ];
  for (const { z, width, depth } of grounds) {
    const block: Block = {
      position: [0, -GROUND_THICKNESS / 2, z],
      size: [width, GROUND_THICKNESS, depth],
      color: GRASS,
    };
    addSolidBox(scene, physics, block).material = material;
  }
  return material;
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
  for (const { x, z, width, depth } of hedges()) {
    addBox(scene, { position: [x, HEDGE_HEIGHT / 2, z], size: [width, HEDGE_HEIGHT, depth], color: HEDGE });
    physics.addFixedBox({ x, y: BARRIER_HEIGHT / 2, z }, { x: width, y: BARRIER_HEIGHT, z: depth });
  }
}

/** Around the world, with the gate, and around the forecourt. */
function hedges(): { x: number; z: number; width: number; depth: number }[] {
  const edge = (WORLD_SIZE - HEDGE_THICKNESS) / 2;
  const inner = WORLD_SIZE - 2 * HEDGE_THICKNESS;
  // It ends inside the portico's pillars.
  const opening = GATE_WIDTH + 1;
  const besideGate = (WORLD_SIZE - opening) / 2;
  const courtEdge = (FORECOURT.width - HEDGE_THICKNESS) / 2;
  const courtEnd = WORLD_SIZE / 2 + FORECOURT.depth - HEDGE_THICKNESS / 2;
  const courtZ = (WORLD_SIZE + FORECOURT.depth) / 2;
  const sides = [-1, 1].flatMap((side) => [
    { x: side * edge, z: 0, width: HEDGE_THICKNESS, depth: inner },
    { x: (side * (opening + besideGate)) / 2, z: edge, width: besideGate, depth: HEDGE_THICKNESS },
    { x: side * courtEdge, z: courtZ, width: HEDGE_THICKNESS, depth: FORECOURT.depth },
  ]);
  return [
    ...sides,
    { x: 0, z: -edge, width: WORLD_SIZE, depth: HEDGE_THICKNESS },
    { x: 0, z: courtEnd, width: FORECOURT.width, depth: HEDGE_THICKNESS },
  ];
}

function addSolidBox(scene: THREE.Scene, physics: PhysicsSystem, block: Block): THREE.Mesh {
  const mesh = addBox(scene, block);
  physics.addFixedBox(mesh.position, new THREE.Vector3(...block.size), mesh.quaternion);
  return mesh;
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
