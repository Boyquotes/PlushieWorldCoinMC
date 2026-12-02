import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { GAITS, type Gait } from './gait.ts';
import { PLAYER_HEIGHT } from './PlayerController.ts';

const MODEL_URL = '/models/plushie_trellis_rigged.glb';
const FADE_SECONDS = 0.2;
/** How fast to turn toward a new direction (per second; higher is snappier). */
const TURN_RATE = 12;

/** Each gait's clip in the model, and how fast to play it: its short legs need quick steps. */
const CLIPS: Record<Gait, { name: string; speed: number }> = {
  idle: { name: 'Idle', speed: 1 },
  walk: { name: 'Walk', speed: 2 },
  run: { name: 'Run', speed: 1.5 },
};

/** The loaded model, which every plushie of the game is a copy of. */
export interface PlushieModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

export async function loadPlushieModel(): Promise<PlushieModel> {
  const { scene, animations } = await new GLTFLoader().loadAsync(MODEL_URL);
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    // Its bounds are those of the rest pose: culling by them would hide a plushie at the screen's edge.
    object.frustumCulled = false;
    // The file leaves metalness out, which glTF reads as full metal: fabric would look black.
    object.material.metalness = 0;
  });
  const height = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).y;
  scene.scale.setScalar(PLAYER_HEIGHT / height);
  return { scene, animations };
}

/** An animated plushie in the scene; `object`'s position is its feet. */
export class Plushie {
  readonly object = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Record<Gait, THREE.AnimationAction>;
  private gait: Gait = 'idle';
  private targetYaw = 0;

  constructor(model: PlushieModel) {
    const body = cloneSkinned(model.scene);
    this.object.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    const action = (gait: Gait) => {
      const { name, speed } = CLIPS[gait];
      const clip = THREE.AnimationClip.findByName(model.animations, name);
      if (!clip) throw new Error(`The plushie model has no "${name}" animation.`);
      return this.mixer.clipAction(clip).setEffectiveTimeScale(speed);
    };
    this.actions = Object.fromEntries(GAITS.map((gait) => [gait, action(gait)])) as typeof this.actions;
    this.actions.idle.play();
  }

  setGait(gait: Gait) {
    if (gait === this.gait) return;
    this.actions[this.gait].fadeOut(FADE_SECONDS);
    this.actions[gait].reset().fadeIn(FADE_SECONDS).play();
    this.gait = gait;
  }

  /** The direction to turn to (0 faces +Z); `atOnce`: without turning through the ones between. */
  face(yaw: number, atOnce = false) {
    this.targetYaw = yaw;
    if (atOnce) this.object.rotation.y = yaw;
  }

  update(deltaTime: number) {
    const turn = shortestTurn(this.object.rotation.y, this.targetYaw);
    this.object.rotation.y += turn * (1 - Math.exp(-TURN_RATE * deltaTime));
    this.mixer.update(deltaTime);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.object.removeFromParent();
    this.object.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    });
  }
}

/** The turn from one yaw to another the short way around, between -π and π. */
function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
