import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CircleBox } from '../src/kiosk/CircleBox.ts';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.ts';
import {
  FLY_CEILING,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PlayerController,
  centerAbove,
  type MoveIntent,
} from '../src/player/PlayerController.ts';
import { JumpEffects } from '../src/player/jumpEffects.ts';
import { JumpMotion } from '../src/player/jumpMotion.ts';
import { buildWorld } from '../src/world/World.ts';
import { FORECOURT, PRICE_BOXES, SPAWN, WORLD_SIZE } from '../src/world/layout.ts';

const STEP = 1 / 60;
const STAY: MoveIntent = { direction: new THREE.Vector3(), run: false, jump: false, climb: 0 };
const NORTH = new THREE.Vector3(0, 0, -1);

async function playerAt(x: number, z: number) {
  const physics = await PhysicsSystem.create();
  buildWorld(new THREE.Scene(), physics);
  const player = new PlayerController(physics, new THREE.Vector3(x, 0.1, z));
  const run = (seconds: number, intent: MoveIntent, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      player.step(STEP, { ...intent, jump: intent.jump && i === 0 });
      physics.step(STEP);
      each?.();
    }
  };
  run(0.5, STAY);
  /** Another player, standing there. */
  const addOther = (x: number, z: number) =>
    physics.addGuidedCapsule(PLAYER_HEIGHT, PLAYER_RADIUS, centerAbove(new THREE.Vector3(x, 0, z)));
  return { physics, player, run, addOther };
}

function assertNear(actual: number, expected: number, tolerance: number) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

test('stands on the ground', async () => {
  const { player, run } = await playerAt(0, 12);
  run(1, STAY);
  assertNear(player.feet.y, 0, 0.05);
  assert.equal(player.gait, 'idle');
});

test('walks, and runs faster', async () => {
  const walker = await playerAt(0, 12);
  walker.run(2, { ...STAY, direction: NORTH });
  assertNear(walker.player.feet.z, 12 - 12, 0.6);
  assert.equal(walker.player.gait, 'walk');

  const runner = await playerAt(0, 12);
  runner.run(2, { ...STAY, direction: NORTH, run: true });
  assertNear(runner.player.feet.z, 12 - 26, 1.5);
  assert.equal(runner.player.gait, 'run');
});

test('stops when the keys are let go', async () => {
  const { player, run } = await playerAt(0, 12);
  run(1, { ...STAY, direction: NORTH, run: true });
  run(0.5, STAY);
  assert.equal(player.gait, 'idle');
});

test('jumps 2.4 high, and lands', async () => {
  const { player, run } = await playerAt(0, 12);
  let top = 0;
  run(1.5, { ...STAY, jump: true }, () => (top = Math.max(top, player.feet.y)));
  assertNear(top, 2.4, 0.15);
  assertNear(player.feet.y, 0, 0.05);
});

test('walks up the ramp onto the platform, and stands still on the slope', async () => {
  const { player, run } = await playerAt(26, -6);
  run(1.5, { ...STAY, direction: NORTH });
  assert.ok(player.feet.y > 0.4, 'on the ramp');
  const before = player.feet;
  run(2, STAY);
  assertNear(player.feet.z, before.z, 0.35);
  run(1.2, { ...STAY, direction: NORTH });
  assertNear(player.feet.y, 2.96, 0.1);
});

test('runs up the ramp without being stopped or thrown off', async () => {
  const { player, run } = await playerAt(26, -2);
  let top = 0;
  run(1.6, { ...STAY, direction: NORTH, run: true }, () => (top = Math.max(top, player.feet.y)));
  assertNear(player.feet.z, -2 - 20.8, 1.5);
  assertNear(player.feet.y, 2.96, 0.1);
  assertNear(top, 2.96, 0.3);
});

test('cannot leave the world', async () => {
  const { player, run } = await playerAt(-20, 20);
  run(5, { ...STAY, direction: new THREE.Vector3(0, 0, 1), run: true, jump: true });
  assert.ok(player.feet.z < WORLD_SIZE / 2 - 1);
  assertNear(player.feet.y, 0, 0.05);
});

test('is stopped by another player, who leaves the way free when gone', async () => {
  const { physics, player, run, addOther } = await playerAt(0, 12);
  const other = addOther(0, 8);
  run(2, { ...STAY, direction: NORTH, run: true });
  assertNear(player.feet.z, 8 + 2 * PLAYER_RADIUS, 0.1);
  physics.removeBody(other);
  run(1, { ...STAY, direction: NORTH });
  assert.ok(player.feet.z < 8);
});

test('is pushed by another player walking into them', async () => {
  const { player, run, addOther } = await playerAt(0, 12);
  const other = addOther(0, 15);
  let z = 15;
  run(1, STAY, () => other.setNextKinematicTranslation(centerAbove(new THREE.Vector3(0, 0, (z -= 3 * STEP)))));
  assert.ok(player.feet.z <= z - 2 * PLAYER_RADIUS + 0.1, `${player.feet.z} is ahead of ${z}`);
  assertNear(player.feet.y, 0, 0.05);
});

test('comes out of another player they appeared in', async () => {
  const { player, run, addOther } = await playerAt(0, 12);
  addOther(0.2, 12);
  run(2, STAY);
  assert.ok(Math.hypot(player.feet.x - 0.2, player.feet.z - 12) > 2 * PLAYER_RADIUS - 0.1);
  assertNear(player.feet.y, 0, 0.05);
});

test('lands on another player they jump on', async () => {
  const { player, run, addOther } = await playerAt(0, 12);
  player.teleport(new THREE.Vector3(0, 3, 12));
  addOther(0, 12);
  run(1, STAY);
  assertNear(player.feet.y, PLAYER_HEIGHT, 0.1);
});

test('the camera sees the world through other players', async () => {
  const { physics, addOther } = await playerAt(0, 12);
  addOther(0, 8);
  physics.step(STEP);
  const eye = new THREE.Vector3(0, 1, 12);
  assertNear(physics.raycast(eye, NORTH, 50)?.distance ?? 0, 0, 5);
  // The hedge at the far end, inside.
  assertNear(physics.raycastWorld(eye, NORTH, WORLD_SIZE)?.distance ?? 0, 12 + WORLD_SIZE / 2 - 1, 0.1);
});

test('is in the air while jumping, and counts jumps', async () => {
  const { player, run } = await playerAt(0, 12);
  assert.equal(player.gait, 'idle');
  run(0.3, { ...STAY, jump: true });
  assert.equal(player.gait, 'air');
  run(1, STAY);
  assert.equal(player.gait, 'idle');
  assert.equal(player.jumps, 1);
});

test('flies up, stays there, and falls back once it stops flying', async () => {
  const { player, run } = await playerAt(0, 12);
  player.flying = true;
  run(0.5, { ...STAY, climb: 1 });
  run(0.5, STAY);
  const { y } = player.feet;
  assert.ok(y > 4, `only ${y} high`);
  run(1, { ...STAY, jump: true });
  assertNear(player.feet.y, y, 0.05);
  assert.equal(player.gait, 'air');
  assert.equal(player.jumps, 0);
  run(0.3, { ...STAY, climb: -1 });
  assert.ok(player.feet.y < y - 2);
  player.flying = false;
  run(1.5, STAY);
  assertNear(player.feet.y, 0, 0.05);
  assert.equal(player.gait, 'idle');
});

test('flies faster than it runs, but neither through walls nor out of the world', async () => {
  const { player, run } = await playerAt(0, 12);
  player.flying = true;
  run(1, { ...STAY, direction: NORTH, run: true });
  // Running goes 13 meters, and flying needs a moment to reach its speed.
  assert.ok(player.feet.z < 12 - 20, `only at ${player.feet.z}`);
  run(5, { ...STAY, climb: 1, run: true });
  assertNear(player.feet.y, FLY_CEILING, 1);
  run(5, { ...STAY, direction: NORTH, run: true, climb: 1 });
  assert.ok(player.feet.z > -WORLD_SIZE / 2 + 1);
  run(5, { ...STAY, run: true, climb: -1 });
  assertNear(player.feet.y, 0, 0.1);
});

test('jumps once more in the air, and only once', async () => {
  const { player, run } = await playerAt(0, 12);
  let top = 0;
  const jump = (seconds: number) => run(seconds, { ...STAY, jump: true }, () => (top = Math.max(top, player.feet.y)));
  jump(0.4);
  jump(0.4);
  jump(0.4);
  assertNear(top, 4.8, 0.3);
  assert.equal(player.jumps, 2);
  run(1.5, STAY);
  assertNear(player.feet.y, 0, 0.05);
  jump(0.3);
  jump(0.3);
  assert.equal(player.jumps, 4);
});

test('cannot jump in the air without having jumped from the ground', async () => {
  const { player, run } = await playerAt(0, 12);
  player.teleport(new THREE.Vector3(0, 10, 12));
  run(0.3, STAY);
  run(0.2, { ...STAY, jump: true });
  assert.equal(player.jumps, 0);
});

test('a box that comes into the circle is solid only once the player is out of it', async () => {
  const { physics, player, run } = await playerAt(0, 0);
  const [block] = PRICE_BOXES;
  const clone = CircleBox.copyOf(new THREE.Scene(), physics, { block, object: new THREE.Group() });
  const update = () => clone.update(STEP, player.feet);
  run(2, STAY, update);
  assertNear(player.feet.y, 0, 0.05);
  run(1, { ...STAY, direction: NORTH }, update);
  assertNear(player.feet.z, -6, 0.6);
  run(1, { ...STAY, direction: new THREE.Vector3(0, 0, 1) }, update);
  assertNear(player.feet.z, -1.5 - PLAYER_RADIUS, 0.1);
  clone.remove();
  run(1, { ...STAY, direction: new THREE.Vector3(0, 0, 1) });
  assert.ok(player.feet.z > 2);
});

test('walks through the gate from the start, and cannot leave the forecourt', async () => {
  const { player, run } = await playerAt(SPAWN[0], SPAWN[2]);
  run(3, { ...STAY, direction: NORTH, run: true });
  assert.ok(player.feet.z < WORLD_SIZE / 2 - 3, `still at ${player.feet.z}`);

  const other = await playerAt(SPAWN[0], SPAWN[2]);
  other.run(4, { ...STAY, direction: new THREE.Vector3(0.7, 0, 0.7), run: true, jump: true });
  const { x, y, z } = other.player.feet;
  assert.ok(x < FORECOURT.width / 2 && z < WORLD_SIZE / 2 + FORECOURT.depth);
  assertNear(y, 0, 0.05);
});

test('double jump flags as double and redirects cleanly in mid-air like a fresh launch', async () => {
  const { player, run } = await playerAt(0, 12);
  // First jump straight north.
  run(0.35, { ...STAY, direction: NORTH, jump: true });
  assert.equal(player.jumps, 1);
  assert.equal(player.lastJumpWasDouble, false);
  const zBeforeDouble = player.feet.z;

  // Double jump toward +X (east): gives a fresh impulse in the new direction right away.
  const east = new THREE.Vector3(1, 0, 0);
  run(0.35, { ...STAY, direction: east, jump: true });
  assert.equal(player.jumps, 2);
  assert.equal(player.lastJumpWasDouble, true);
  assert.ok(player.feet.x > 1.2, `expected crisp mid-air redirect east, got x=${player.feet.x}`);
  assert.ok(player.feet.z <= zBeforeDouble + 0.5);
});

test('JumpMotion animates natural airborne pose, double-jump somersault, and landing squash without bone drift', () => {
  const body = new THREE.Group();
  const names = ['Chest', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R', 'Horn_L', 'Horn_R'];
  const bones = Object.fromEntries(
    names.map((name) => {
      const bone = new THREE.Object3D();
      bone.name = name;
      body.add(bone);
      return [name, bone];
    })
  );

  const motion = new JumpMotion(body);
  // 1st jump: stretches upward and raises arms / strides legs without accumulating across frames.
  motion.setGait('air');
  motion.onJump(false);
  assert.ok(motion.currentScaleY > 1.05);
  for (let i = 0; i < 15; i++) {
    motion.beforeMixer();
    motion.update(STEP, i * 0.14);
  }
  assert.ok(bones.Arm_L.rotation.z < -0.5, 'left arm should lift during jump');
  assert.ok(bones.Arm_R.rotation.z > 0.5, 'right arm should lift during jump');
  assert.ok(Math.abs(bones.Leg_L.rotation.x) < 1.2 && Math.abs(bones.Leg_R.rotation.x) < 1.2, 'legs must not accumulate spin');

  // Double jump: starts a full 360-degree mid-air forward flip with anticipation coil -> energetic stretch.
  motion.onJump(true);
  assert.equal(motion.isFlipping, true);
  assert.ok(motion.currentScaleY < 0.9, 'brief mid-air coil before re-launch');
  let maxFlip = 0;
  let stretchedAfterCoil = false;
  for (let i = 0; i < 35; i++) {
    motion.beforeMixer();
    motion.update(STEP, 2.2 + i * 0.08);
    maxFlip = Math.max(maxFlip, motion.flipPivot.rotation.x);
    if (i > 4 && motion.currentScaleY > 1.1) stretchedAfterCoil = true;
  }
  assert.ok(stretchedAfterCoil, 'double jump should rebound into an energetic stretch');
  assert.ok(maxFlip > Math.PI * 1.8, `double jump should complete a full somersault, got ${maxFlip}`);
  assert.equal(motion.isFlipping, false);

  // Fall then land: triggers cushioned squash and returns bones cleanly to rest pose.
  for (let i = 0; i < 25; i++) {
    motion.beforeMixer();
    motion.update(STEP, Math.max(0, 4.5 - i * 0.18));
  }
  const impact = motion.setGait('idle');
  assert.ok(impact > 0.5);
  assert.ok(motion.currentScaleY < 0.9, 'landing should squash the plushie');
  for (let i = 0; i < 40; i++) {
    motion.beforeMixer();
    motion.update(STEP, 0);
  }
  assertNear(motion.currentScaleY, 1, 0.03);
  assertNear(bones.Leg_L.rotation.x, 0, 0.03);
  assertNear(bones.Arm_L.rotation.z, 0, 0.03);
});

test('JumpEffects spawns and cleans up double-jump air rings', () => {
  const scene = new THREE.Scene();
  const effects = new JumpEffects();
  effects.spawnDoubleJump(scene, new THREE.Vector3(0, 2.2, 0));
  effects.spawnGroundPuff(scene, new THREE.Vector3(0, 0, 0), 0.7);
  assert.equal(effects.activeCount, 2);
  assert.equal(scene.children.length, 2);

  for (let i = 0; i < 40; i++) effects.update(STEP);
  assert.equal(effects.activeCount, 0);
  assert.equal(scene.children.length, 0);
  effects.dispose();
});
