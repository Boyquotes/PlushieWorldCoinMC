import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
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
