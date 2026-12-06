import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Flashlight } from '../src/player/Flashlight.ts';
import { addHeadlamp, Headlamp } from '../src/player/headlamp.ts';
import { DEFAULT_SETTINGS, parseSettings } from '../src/settings/Settings.ts';
import { Sky } from '../src/world/Sky.ts';

test('settings kept are read again, and wrong ones are left out', () => {
  const kept = { ...DEFAULT_SETTINGS, night: true, masterVolume: 35, shadows: 'off', fieldOfView: 75 };
  assert.deepEqual(parseSettings(JSON.stringify(kept)), kept);
  const wrong = { night: 'yes', masterVolume: 900, shadows: 'huge', fieldOfView: null, other: 1 };
  assert.deepEqual(parseSettings(JSON.stringify(wrong)), DEFAULT_SETTINGS);
  for (const text of ['', 'no', '[]', 'null', '3']) assert.deepEqual(parseSettings(text), DEFAULT_SETTINGS);
});

test('night comes little by little, and is there at once when the game starts with it', () => {
  const scene = new THREE.Scene();
  const brightness = () => (scene.background as THREE.Color).getHSL({ h: 0, s: 0, l: 0 }).l;
  const sky = new Sky(scene);
  sky.setNight(false);
  const day = brightness();
  sky.setNight(true);
  sky.update(1);
  const evening = brightness();
  sky.update(5);
  const night = brightness();
  assert.ok(day > evening && evening > night, `${day} ${evening} ${night}`);
  sky.setNight(false);
  sky.update(5);
  assert.equal(brightness(), day);

  new Sky(scene).setNight(true);
  assert.equal(brightness(), night);
});

test('the flashlight shines ahead of the plushie, follows it, and respects shadow settings', () => {
  const scene = new THREE.Scene();
  const flashlight = new Flashlight(scene);
  assert.equal(flashlight.isLit, false);

  flashlight.setLit(true);
  assert.equal(flashlight.isLit, true);

  const plushie = new THREE.Object3D();
  plushie.position.set(4, 1, -6);
  plushie.rotation.y = Math.PI / 2;
  flashlight.follow(plushie);
  scene.updateMatrixWorld(true);

  const lampWorld = flashlight.light.getWorldPosition(new THREE.Vector3());
  const targetWorld = flashlight.light.target.getWorldPosition(new THREE.Vector3());
  // Facing +X (rotation.y = π/2): the target is well ahead in +X and lower than the lamp.
  assert.ok(targetWorld.x > lampWorld.x + 10, `${targetWorld.x} should be ahead of ${lampWorld.x}`);
  assert.ok(Math.abs(targetWorld.z - lampWorld.z) < 0.01);
  assert.ok(targetWorld.y < lampWorld.y);

  flashlight.setShadows('off');
  assert.equal(flashlight.light.castShadow, false);
  flashlight.setShadows('low');
  assert.equal(flashlight.light.castShadow, true);
  assert.equal(flashlight.light.shadow.mapSize.x, 512);
  flashlight.setShadows('high');
  assert.equal(flashlight.light.shadow.mapSize.x, 1024);

  flashlight.setLit(false);
  assert.equal(flashlight.isLit, false);
});

test('the headlamp sits on the plushie head at night and the light beam originates from its lens', () => {
  const model = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.position.set(0, 0.9, 0);
  model.add(bone);
  addHeadlamp(model, bone);

  const scene = new THREE.Scene();
  const bodyA = model.clone(true);
  const bodyB = model.clone(true);
  bodyA.position.set(3, 0, -5);
  bodyA.rotation.y = Math.PI / 2;
  scene.add(bodyA, bodyB);

  const headlampA = new Headlamp(bodyA);
  const headlampB = new Headlamp(bodyB);
  const lampGroupA = bodyA.getObjectByName('plushie-headlamp')!;
  const lensA = bodyA.getObjectByName('plushie-headlamp-lens') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const lensB = bodyB.getObjectByName('plushie-headlamp-lens') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  assert.equal(lampGroupA.visible, false);

  // Night mode ON: headlamp appears on head and lens glows; turning A off keeps headlamp worn but dims only A's lens.
  headlampA.setState(true, true);
  headlampB.setState(true, true);
  assert.equal(lampGroupA.visible, true);
  const litColor = lensA.material.color.getHex();
  headlampA.setState(true, false);
  assert.equal(lampGroupA.visible, true);
  assert.notEqual(lensA.material.color.getHex(), litColor);
  assert.equal(lensB.material.color.getHex(), litColor);

  // Beam originates from the live headlamp lens world position.
  bodyA.updateMatrixWorld(true);
  const origin = headlampA.emitterPosition(new THREE.Vector3());
  assert.ok(origin);
  assert.ok(origin.y > 1.35 && origin.y < 1.55, `headlamp lens height ${origin.y}`);
  assert.ok(origin.x > bodyA.position.x + 0.35, `headlamp lens x ${origin.x} should sit in front of head`);

  const flashlight = new Flashlight(scene);
  flashlight.setLit(true);
  flashlight.follow(bodyA, origin);
  scene.updateMatrixWorld(true);

  const spotPos = flashlight.light.getWorldPosition(new THREE.Vector3());
  assert.ok(spotPos.distanceTo(origin) < 0.001, 'SpotLight should originate directly from the headlamp lens');

  headlampA.dispose();
  headlampB.dispose();
  flashlight.dispose();
});
