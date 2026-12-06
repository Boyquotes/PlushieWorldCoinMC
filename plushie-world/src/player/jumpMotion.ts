import * as THREE from 'three';
import type { Gait } from './gait.ts';
import { PLAYER_HEIGHT } from './PlayerController.ts';

/** Center of mass height used as the pivot for airborne pitch and double-jump somersaults. */
const CENTER_Y = PLAYER_HEIGHT * 0.48;
/** Duration of the joyful 360-degree forward tuck somersault on a double jump (seconds). */
const DOUBLE_FLIP_DURATION = 0.44;
/** Brief mid-air coil before bursting upward on a double jump (seconds). */
const DOUBLE_COIL_DURATION = 0.055;
/** Spring tuning for soft, volume-preserving plushie squash & stretch. */
const SPRING_STIFFNESS = 220;
const SPRING_DAMPING = 15.5;
const AIR_BLEND_IN = 16;
const AIR_BLEND_OUT = 20;

interface RigBones {
  chest: THREE.Object3D | null;
  armL: THREE.Object3D | null;
  armR: THREE.Object3D | null;
  legL: THREE.Object3D | null;
  legR: THREE.Object3D | null;
  hornL: THREE.Object3D | null;
  hornR: THREE.Object3D | null;
}

type BoneKey = keyof RigBones;
const BONE_KEYS: readonly BoneKey[] = ['chest', 'armL', 'armR', 'legL', 'legR', 'hornL', 'hornR'];

/**
 * Adds natural, lively airborne motion to a plushie rig:
 * - Volume-preserving squash & stretch on takeoff, mid-air double-jump push-off, and landing cushion.
 * - Procedural limb & horn poses driven by vertical velocity (arms lifting, alternating leaping stride, air flutter).
 * - A snappy 360-degree forward tuck somersault on double jump so the second jump unmistakably feels like a brand-new launch.
 */
export class JumpMotion {
  /** Root pivot anchored at the soles of the feet (y = 0) for squash & stretch. */
  readonly root = new THREE.Group();
  /** Inner pivot at center-of-mass height for airborne pitch and double-jump somersaults. */
  readonly flipPivot = new THREE.Group();

  private readonly bones: RigBones;
  private readonly applied: Record<BoneKey, THREE.Quaternion> = {
    chest: new THREE.Quaternion(),
    armL: new THREE.Quaternion(),
    armR: new THREE.Quaternion(),
    legL: new THREE.Quaternion(),
    legR: new THREE.Quaternion(),
    hornL: new THREE.Quaternion(),
    hornR: new THREE.Quaternion(),
  };
  private readonly tempEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  private readonly tempQuat = new THREE.Quaternion();
  private hasAppliedBones = false;
  private scaleY = 1;
  private scaleVelocity = 0;
  private airBlend = 0;
  private airTime = 0;
  private gait: Gait = 'idle';
  private vy = 0;
  private lastFeetY: number | null = null;
  private maxFallSpeed = 0;
  private leadLeg: 1 | -1 = 1;
  /** Elapsed time inside the current double-jump flip, or null when not flipping. */
  private flipElapsed: number | null = null;
  private doubleCoilRemaining = 0;

  constructor(body: THREE.Object3D) {
    this.flipPivot.position.y = CENTER_Y;
    body.position.y -= CENTER_Y;
    this.flipPivot.add(body);
    this.root.add(this.flipPivot);

    this.bones = {
      chest: body.getObjectByName('Chest') ?? null,
      armL: body.getObjectByName('Arm_L') ?? null,
      armR: body.getObjectByName('Arm_R') ?? null,
      legL: body.getObjectByName('Leg_L') ?? null,
      legR: body.getObjectByName('Leg_R') ?? null,
      hornL: body.getObjectByName('Horn_L') ?? null,
      hornR: body.getObjectByName('Horn_R') ?? null,
    };
  }

  get isFlipping(): boolean {
    return this.flipElapsed !== null;
  }

  get currentScaleY(): number {
    return this.scaleY;
  }

  /** Call whenever the plushie's gait changes; returns landing impact (0..1) when touching down from the air. */
  setGait(next: Gait): number {
    const wasAir = this.gait === 'air';
    this.gait = next;
    if (wasAir && next !== 'air') {
      const impact = THREE.MathUtils.clamp(this.maxFallSpeed / 12, 0.32, 1);
      this.onLand(impact);
      return impact;
    }
    if (!wasAir && next === 'air') {
      this.airTime = 0;
      this.maxFallSpeed = 0;
    }
    return 0;
  }

  /** Triggers takeoff squash-stretch, stride alternation, and (for double jump) the mid-air re-launch flip. */
  onJump(isDouble: boolean) {
    this.leadLeg = this.leadLeg === 1 ? -1 : 1;
    this.vy = 10.2;
    this.airTime = 0;
    this.maxFallSpeed = 0;

    if (isDouble) {
      // Brief mid-air compression before snapping into a tall energetic rebound + 360° tuck somersault.
      this.scaleY = 0.82;
      this.scaleVelocity = -0.6;
      this.doubleCoilRemaining = DOUBLE_COIL_DURATION;
      this.flipElapsed = 0;
    } else {
      this.scaleY = 1.14;
      this.scaleVelocity = 1.5;
      this.flipElapsed = null;
      this.doubleCoilRemaining = 0;
    }
  }

  /** Call right BEFORE `mixer.update(deltaTime)` so non-keyframed bones never accumulate offsets across frames. */
  beforeMixer() {
    if (!this.hasAppliedBones) return;
    for (const key of BONE_KEYS) {
      const bone = this.bones[key];
      if (!bone) continue;
      this.tempQuat.copy(this.applied[key]).invert();
      bone.quaternion.multiply(this.tempQuat);
      this.applied[key].identity();
    }
    this.hasAppliedBones = false;
  }

  /** Call every frame AFTER `mixer.update(deltaTime)` so procedural jump poses layer cleanly over the rig. */
  update(deltaTime: number, feetY: number) {
    const dt = Math.min(deltaTime, 0.05);
    this.updateVerticalVelocity(dt, feetY);
    this.updateSpring(dt);
    this.updateAirBlend(dt);
    this.applyBodyPose(dt);
    this.applyBonePose();
  }

  private onLand(impact: number) {
    this.scaleY = 1 - 0.22 * impact;
    this.scaleVelocity = -1.7 * impact;
    this.flipElapsed = null;
    this.doubleCoilRemaining = 0;
    this.maxFallSpeed = 0;
  }

  private updateVerticalVelocity(dt: number, feetY: number) {
    if (this.lastFeetY !== null && dt > 0) {
      const dy = feetY - this.lastFeetY;
      // Ignore teleports / respawns.
      if (Math.abs(dy) < 4) {
        const instantVy = dy / dt;
        const smoothing = 1 - Math.exp(-24 * dt);
        this.vy = THREE.MathUtils.lerp(this.vy, instantVy, smoothing);
      } else {
        this.vy = 0;
      }
    }
    this.lastFeetY = feetY;

    if (this.gait === 'air') {
      this.airTime += dt;
      if (this.vy < 0) this.maxFallSpeed = Math.max(this.maxFallSpeed, -this.vy);
    } else {
      this.vy = 0;
    }
  }

  private updateSpring(dt: number) {
    if (this.doubleCoilRemaining > 0) {
      this.doubleCoilRemaining -= dt;
      if (this.doubleCoilRemaining <= 0) {
        // Snap from mid-air coil into a fresh energetic vertical stretch!
        this.scaleY = 1.22;
        this.scaleVelocity = 2.6;
      }
    }

    const force = (1 - this.scaleY) * SPRING_STIFFNESS - this.scaleVelocity * SPRING_DAMPING;
    this.scaleVelocity += force * dt;
    this.scaleY = THREE.MathUtils.clamp(this.scaleY + this.scaleVelocity * dt, 0.72, 1.32);

    const scaleXZ = 1 / Math.sqrt(this.scaleY);
    this.root.scale.set(scaleXZ, this.scaleY, scaleXZ);
  }

  private updateAirBlend(dt: number) {
    const target = this.gait === 'air' ? 1 : 0;
    const rate = target > this.airBlend ? AIR_BLEND_IN : AIR_BLEND_OUT;
    this.airBlend += (target - this.airBlend) * (1 - Math.exp(-rate * dt));
    if (target === 0 && this.airBlend < 0.002) this.airBlend = 0;
  }

  private applyBodyPose(dt: number) {
    const rise = THREE.MathUtils.clamp(this.vy / 10, -1, 1);
    const naturalPitch = this.airBlend * (rise >= 0 ? 0.12 * rise : 0.07 * rise);

    if (this.flipElapsed !== null) {
      this.flipElapsed += dt;
      const progress = Math.min(1, this.flipElapsed / DOUBLE_FLIP_DURATION);
      const eased = easeFlip(progress);
      this.flipPivot.rotation.x = eased * Math.PI * 2 + naturalPitch * progress;
      if (progress >= 1) this.flipElapsed = null;
    } else {
      this.flipPivot.rotation.x = naturalPitch;
    }
  }

  private applyBonePose() {
    if (this.airBlend <= 0.001) return;

    const blend = this.airBlend;
    const rise = THREE.MathUtils.clamp(this.vy / 10, -1, 1);
    const fallFactor = THREE.MathUtils.clamp(-rise, 0, 1);
    const riseFactor = THREE.MathUtils.clamp(rise, 0, 1);
    const flutter = Math.sin(this.airTime * 11) * fallFactor;

    const flipProgress = this.flipElapsed !== null ? Math.min(1, this.flipElapsed / DOUBLE_FLIP_DURATION) : 0;
    const tuck = this.flipElapsed !== null ? Math.sin(Math.PI * flipProgress) : 0;
    const flourish = this.flipElapsed !== null ? Math.max(0, (flipProgress - 0.7) / 0.3) : 0;

    // Arms: lift joyfully on launch, spread wider & flutter gently in descent, hug in during double-jump tuck.
    const armLift = (0.9 + 0.16 * riseFactor + 0.36 * fallFactor + 0.1 * flutter + 0.25 * flourish) * (1 - 0.45 * tuck);
    const armForward = 0.26 * riseFactor + 0.58 * tuck - 0.12 * fallFactor;
    this.applyBoneOffset('armL', -armForward * blend, -armLift * blend);
    this.applyBoneOffset('armR', -armForward * blend, armLift * blend);

    // Legs: dynamic alternating stride on takeoff, relaxed tuck at apex, reaching for ground on fall,
    // and both knees tucked cleanly upward during the double-jump somersault.
    const strideLead = -0.52 * riseFactor - 0.18 * (1 - riseFactor) + 0.06 * flutter;
    const strideTrail = 0.36 * riseFactor - 0.08 * (1 - riseFactor) - 0.06 * flutter;
    const tuckLift = -0.74 * tuck;

    const leftLegX = THREE.MathUtils.lerp(this.leadLeg === 1 ? strideLead : strideTrail, tuckLift, tuck);
    const rightLegX = THREE.MathUtils.lerp(this.leadLeg === 1 ? strideTrail : strideLead, tuckLift, tuck);
    this.applyBoneOffset('legL', leftLegX * blend, 0);
    this.applyBoneOffset('legR', rightLegX * blend, 0);

    // Chest tilts gently upward on launch and peers slightly down toward landing during descent.
    this.applyBoneOffset('chest', (-0.09 * rise + 0.12 * tuck) * blend, 0);

    // Soft secondary plushie flop on the horns (drag downward on launch, float upward during descent).
    const hornFlop = (-0.13 * rise + 0.05 * flutter) * blend;
    const hornSplay = (0.08 * fallFactor - 0.06 * riseFactor) * blend;
    this.applyBoneOffset('hornL', hornFlop, -hornSplay);
    this.applyBoneOffset('hornR', hornFlop, hornSplay);
    this.hasAppliedBones = true;
  }

  private applyBoneOffset(key: BoneKey, rx: number, rz: number) {
    const bone = this.bones[key];
    if (!bone) return;
    this.tempEuler.set(rx, 0, rz, 'XYZ');
    this.applied[key].setFromEuler(this.tempEuler);
    bone.quaternion.multiply(this.applied[key]);
  }
}

/** Smooth curve from 0 to 1: brisk energetic kickoff settling softly back upright near the new apex. */
function easeFlip(t: number): number {
  const smooth = t * t * (3 - 2 * t);
  const easeOut = 1 - Math.pow(1 - t, 3);
  return 0.45 * smooth + 0.55 * easeOut;
}
