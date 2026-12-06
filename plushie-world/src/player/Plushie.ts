import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { volumeAt, type Sounds } from '../audio/Sounds.ts';
import { addEyes, Blinking } from './eyes.ts';
import { addHeadlamp, Headlamp } from './headlamp.ts';
import { addHornHalos, HornHalos, HornLight } from './hornHalo.ts';
import { JumpEffects } from './jumpEffects.ts';
import { JumpMotion } from './jumpMotion.ts';
import type { Gait } from './gait.ts';
import { PLAYER_HEIGHT } from './PlayerController.ts';

const MODEL_URL = '/models/plushie_trellis_rigged.glb';
const FACE_BONE = 'Chest';
const FADE_SECONDS = 0.2;
/** How fast to turn toward a new direction (per second; higher is snappier). */
const TURN_RATE = 12;

/** Each gait's clip in the model, and how fast to play it: its short legs need quick steps. */
const CLIPS: Record<Gait, { name: string; speed: number }> = {
  idle: { name: 'Idle', speed: 1 },
  walk: { name: 'Walk', speed: 2.8 },
  run: { name: 'Run', speed: 2.1 },
  // The model has no jump: it keeps its standing pose.
  air: { name: 'Idle', speed: 1 },
};
/** A foot lands at the start and in the middle of the walk and run clips. */
const STEPS_PER_CLIP = 2;

/** The loaded model, which every plushie of the game is a copy of. */
export interface PlushieModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  /** The light of all the plushies' horns. */
  hornLight: HornLight;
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
  const faceBone = boneOf(scene);
  addEyes(scene, faceBone);
  addHeadlamp(scene, faceBone);
  const hornLight = new HornLight();
  addHornHalos(scene, hornLight);
  return { scene, animations, hornLight };
}

/** The bone that moves the face. */
function boneOf(scene: THREE.Object3D): THREE.Object3D {
  const bone = scene.getObjectByName(FACE_BONE);
  if (!bone) throw new Error(`The plushie model has no "${FACE_BONE}" bone.`);
  return bone;
}

/** An animated plushie in the scene, with the sounds it makes; `object`'s position is its feet. */
export class Plushie {
  readonly object = new THREE.Group();
  private readonly sounds: Sounds;
  private readonly blinking: Blinking;
  private readonly headlamp: Headlamp;
  private readonly hornHalos: HornHalos;
  private readonly jumpMotion: JumpMotion;
  private readonly jumpEffects = new JumpEffects();
  private readonly mixer: THREE.AnimationMixer;
  private readonly animations: THREE.AnimationClip[];
  private gait: Gait = 'idle';
  private targetYaw = 0;
  private jumps: number | null = null;
  private airJumps = 0;
  private pendingLandingImpact = 0;
  /** Half of the walk or run clip now played: a new one is a foot landing. */
  private stepIndex = 0;

  constructor(model: PlushieModel, sounds: Sounds) {
    this.sounds = sounds;
    this.animations = model.animations;
    const body = cloneSkinned(model.scene);
    this.jumpMotion = new JumpMotion(body);
    this.object.add(this.jumpMotion.root);
    this.blinking = new Blinking(body);
    this.headlamp = new Headlamp(body);
    this.hornHalos = new HornHalos(body, model.hornLight);
    this.mixer = new THREE.AnimationMixer(body);
    this.actionOf('idle').play();
  }

  setGait(gait: Gait) {
    if (gait === this.gait) return;
    const landingImpact = this.jumpMotion.setGait(gait);
    if (gait !== 'air') this.airJumps = 0;
    if (landingImpact > 0) this.pendingLandingImpact = landingImpact;

    const [before, next] = [this.actionOf(this.gait), this.actionOf(gait)];
    if (before !== next) {
      before.fadeOut(FADE_SECONDS);
      next.reset().setEffectiveTimeScale(CLIPS[gait].speed).fadeIn(FADE_SECONDS).play();
    }
    this.gait = gait;
    this.stepIndex = 0;
  }

  /** How many times they jumped: one more than before triggers takeoff feel, audio, and air effects. */
  setJumps(jumps: number, listener: THREE.Vector3, isDouble?: boolean) {
    if (this.jumps !== null && jumps > this.jumps) {
      this.airJumps++;
      const doubleJump = isDouble ?? this.airJumps >= 2;
      this.sounds.jump(this.volumeFor(listener), doubleJump);
      this.jumpMotion.onJump(doubleJump);
      if (doubleJump) {
        this.jumpEffects.spawnDoubleJump(this.object.parent, this.object.position);
      } else {
        this.jumpEffects.spawnGroundPuff(this.object.parent, this.object.position, 0.55);
      }
    }
    this.jumps = jumps;
  }

  /** The direction to turn to (0 faces +Z); `atOnce`: without turning through the ones between. */
  face(yaw: number, atOnce = false) {
    this.targetYaw = yaw;
    if (atOnce) this.object.rotation.y = yaw;
  }

  /** Shows the headlamp on the plushie's head at night, and lights or dims its lens. */
  setHeadlamp(shown: boolean, lit: boolean) {
    this.headlamp.setState(shown, lit);
  }

  /** Live world position of the headlamp lens, after updating the plushie's transforms. */
  headlampOrigin(target: THREE.Vector3): THREE.Vector3 | undefined {
    this.object.updateMatrixWorld(true);
    return this.headlamp.emitterPosition(target) ?? undefined;
  }

  /** `listener`: where the sounds are heard from. */
  update(deltaTime: number, listener: THREE.Vector3) {
    const turn = shortestTurn(this.object.rotation.y, this.targetYaw);
    this.object.rotation.y += turn * (1 - Math.exp(-TURN_RATE * deltaTime));
    this.jumpMotion.beforeMixer();
    this.mixer.update(deltaTime);
    this.jumpMotion.update(deltaTime, this.object.position.y);
    if (this.pendingLandingImpact > 0) {
      const impact = this.pendingLandingImpact;
      this.pendingLandingImpact = 0;
      this.sounds.land(impact, this.volumeFor(listener));
      this.jumpEffects.spawnGroundPuff(this.object.parent, this.object.position, impact);
    }
    this.jumpEffects.update(deltaTime);
    this.blinking.update(deltaTime);
    this.hornHalos.update();
    this.playSteps(listener);
  }

  dispose() {
    this.jumpEffects.dispose();
    this.headlamp.dispose();
    this.mixer.stopAllAction();
    this.object.removeFromParent();
    this.object.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    });
  }

  private playSteps(listener: THREE.Vector3) {
    if (this.gait !== 'walk' && this.gait !== 'run') return;
    const action = this.actionOf(this.gait);
    const stepIndex = Math.floor((action.time / action.getClip().duration) * STEPS_PER_CLIP);
    if (stepIndex === this.stepIndex) return;
    this.stepIndex = stepIndex;
    this.sounds.step(this.gait === 'run', this.volumeFor(listener));
  }

  private volumeFor(listener: THREE.Vector3): number {
    return volumeAt(this.object.position.distanceTo(listener));
  }

  /** The mixer keeps one action for each clip. */
  private actionOf(gait: Gait): THREE.AnimationAction {
    const { name } = CLIPS[gait];
    const clip = THREE.AnimationClip.findByName(this.animations, name);
    if (!clip) throw new Error(`The plushie model has no "${name}" animation.`);
    return this.mixer.clipAction(clip);
  }
}

/** The turn from one yaw to another the short way around, between -π and π. */
function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
