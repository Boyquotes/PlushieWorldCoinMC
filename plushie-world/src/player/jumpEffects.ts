import * as THREE from 'three';

const RING_COLOR = 0xfff6d6;
const PULSE_COLOR = 0xffe07a;
const PUFF_COLOR = 0xffffff;
const GROUND_RING_COLOR = 0xeff5e8;

const DOUBLE_DURATION = 0.44;
const GROUND_DURATION = 0.28;
const DOUBLE_PUFF_COUNT = 6;
const GROUND_PUFF_COUNT = 4;

interface PuffParticle {
  mesh: THREE.Mesh;
  dirX: number;
  dirZ: number;
  speed: number;
  drop: number;
  baseScale: number;
}

interface BurstEffect {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMaterial: THREE.MeshBasicMaterial;
  pulse: THREE.Mesh | null;
  pulseMaterial: THREE.MeshBasicMaterial | null;
  puffs: PuffParticle[];
  puffMaterial: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  isDouble: boolean;
  strength: number;
}

let sharedTorus: THREE.TorusGeometry | null = null;
let sharedPulse: THREE.RingGeometry | null = null;
let sharedPuff: THREE.IcosahedronGeometry | null = null;

function geometries() {
  sharedTorus ??= new THREE.TorusGeometry(0.42, 0.032, 10, 32).rotateX(Math.PI / 2);
  sharedPulse ??= new THREE.RingGeometry(0.16, 0.44, 28).rotateX(-Math.PI / 2);
  sharedPuff ??= new THREE.IcosahedronGeometry(0.11, 1);
  return { torus: sharedTorus, pulse: sharedPulse, puff: sharedPuff };
}

/**
 * Lightweight world-space visual bursts anchored at the plushie's feet:
 * - Double jump: crisp luminous air-cushion ring + radial cloud puffs that stay behind as the plushie launches upward.
 * - Ground takeoff / landing: soft, subtle dust ring.
 */
export class JumpEffects {
  private readonly active: BurstEffect[] = [];

  /** Spawns a crisp mid-air springboard ring & puff burst right under the plushie's feet on double jump. */
  spawnDoubleJump(parent: THREE.Object3D | null, feet: THREE.Vector3) {
    if (!parent) return;
    const { torus, pulse, puff } = geometries();
    const group = new THREE.Group();
    group.position.set(feet.x, feet.y + 0.06, feet.z);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: RING_COLOR,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(torus, ringMaterial);
    ring.scale.setScalar(0.48);
    ring.renderOrder = 2;
    group.add(ring);

    const pulseMaterial = new THREE.MeshBasicMaterial({
      color: PULSE_COLOR,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pulseMesh = new THREE.Mesh(pulse, pulseMaterial);
    pulseMesh.scale.setScalar(0.5);
    pulseMesh.renderOrder = 2;
    group.add(pulseMesh);

    const puffMaterial = new THREE.MeshBasicMaterial({
      color: PUFF_COLOR,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const puffs: PuffParticle[] = [];
    for (let i = 0; i < DOUBLE_PUFF_COUNT; i++) {
      const angle = (i / DOUBLE_PUFF_COUNT) * Math.PI * 2 + 0.25;
      const mesh = new THREE.Mesh(puff, puffMaterial);
      mesh.renderOrder = 2;
      group.add(mesh);
      puffs.push({
        mesh,
        dirX: Math.cos(angle),
        dirZ: Math.sin(angle),
        speed: 1.55 + (i % 2) * 0.28,
        drop: 0.42,
        baseScale: 0.95 + (i % 2) * 0.25,
      });
    }

    parent.add(group);
    this.active.push({
      group,
      ring,
      ringMaterial,
      pulse: pulseMesh,
      pulseMaterial,
      puffs,
      puffMaterial,
      age: 0,
      duration: DOUBLE_DURATION,
      isDouble: true,
      strength: 1,
    });
  }

  /** Spawns a subtle ground ring & puff burst when taking off or landing on the ground. */
  spawnGroundPuff(parent: THREE.Object3D | null, feet: THREE.Vector3, strength = 0.6) {
    if (!parent) return;
    const { torus, puff } = geometries();
    const clamped = THREE.MathUtils.clamp(strength, 0.3, 1);
    const group = new THREE.Group();
    group.position.set(feet.x, feet.y + 0.04, feet.z);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: GROUND_RING_COLOR,
      transparent: true,
      opacity: 0.42 * clamped,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(torus, ringMaterial);
    ring.scale.set(0.45, 0.4, 0.45);
    ring.renderOrder = 1;
    group.add(ring);

    const puffMaterial = new THREE.MeshBasicMaterial({
      color: GROUND_RING_COLOR,
      transparent: true,
      opacity: 0.48 * clamped,
      depthWrite: false,
    });
    const puffs: PuffParticle[] = [];
    for (let i = 0; i < GROUND_PUFF_COUNT; i++) {
      const angle = (i / GROUND_PUFF_COUNT) * Math.PI * 2 + 0.4;
      const mesh = new THREE.Mesh(puff, puffMaterial);
      mesh.renderOrder = 1;
      group.add(mesh);
      puffs.push({
        mesh,
        dirX: Math.cos(angle),
        dirZ: Math.sin(angle),
        speed: 0.9 + clamped * 0.45,
        drop: -0.22,
        baseScale: 0.55 + clamped * 0.28,
      });
    }

    parent.add(group);
    this.active.push({
      group,
      ring,
      ringMaterial,
      pulse: null,
      pulseMaterial: null,
      puffs,
      puffMaterial,
      age: 0,
      duration: GROUND_DURATION,
      isDouble: false,
      strength: clamped,
    });
  }

  update(deltaTime: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const burst = this.active[i];
      burst.age += deltaTime;
      const t = Math.min(1, burst.age / burst.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const fade = Math.pow(1 - t, 1.7);

      if (burst.isDouble) {
        const ringScale = 0.48 + easeOut * 1.65;
        burst.ring.scale.set(ringScale, Math.max(0.25, 1 - t * 0.7), ringScale);
        burst.ringMaterial.opacity = 0.92 * fade;

        if (burst.pulse && burst.pulseMaterial) {
          const pulseScale = 0.5 + easeOut * 2.05;
          burst.pulse.scale.setScalar(pulseScale);
          burst.pulseMaterial.opacity = 0.55 * Math.pow(1 - t, 2.2);
        }

        burst.puffMaterial.opacity = 0.78 * fade;
        for (const p of burst.puffs) {
          const dist = 0.26 + easeOut * p.speed * 0.65;
          p.mesh.position.set(p.dirX * dist, -easeOut * p.drop * 0.45, p.dirZ * dist);
          const s = p.baseScale * (0.65 + easeOut * 0.55) * (1 - t * 0.65);
          p.mesh.scale.setScalar(Math.max(0.01, s));
        }
      } else {
        const ringScale = 0.45 + easeOut * (0.75 + burst.strength * 0.45);
        burst.ring.scale.set(ringScale, 0.35, ringScale);
        burst.ringMaterial.opacity = 0.42 * burst.strength * fade;

        burst.puffMaterial.opacity = 0.48 * burst.strength * fade;
        for (const p of burst.puffs) {
          const dist = 0.22 + easeOut * p.speed * 0.42;
          p.mesh.position.set(p.dirX * dist, -easeOut * p.drop * 0.35, p.dirZ * dist);
          const s = p.baseScale * (1 - t * 0.75);
          p.mesh.scale.setScalar(Math.max(0.01, s));
        }
      }

      if (t >= 1) {
        this.disposeBurst(burst);
        this.active.splice(i, 1);
      }
    }
  }

  get activeCount(): number {
    return this.active.length;
  }

  dispose() {
    for (const burst of this.active) this.disposeBurst(burst);
    this.active.length = 0;
  }

  private disposeBurst(burst: BurstEffect) {
    burst.group.removeFromParent();
    burst.ringMaterial.dispose();
    burst.pulseMaterial?.dispose();
    burst.puffMaterial.dispose();
  }
}
