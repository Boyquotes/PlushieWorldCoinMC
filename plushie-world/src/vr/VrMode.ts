import * as THREE from 'three';
import type { InputManager } from '../input/InputManager.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { PLAYER_HEIGHT } from '../player/PlayerController.ts';

/** Behind the player: how far, and how high above their feet. */
const BEHIND_DISTANCE = 4.5;
const BEHIND_HEIGHT = 2.6;
const MIN_BEHIND_DISTANCE = 1;
const WALL_MARGIN = 0.4;
/** How fast the view follows jumps (per second): not at once, which would be uncomfortable. */
const RISE_RATE = 6;
/** Farther than this, it goes there at once (a respawn). */
const RISE_JUMP = 8;
const SNAP_TURN = Math.PI / 6;
/** The stick must come back below the second one before it turns again. */
const SNAP_AT = 0.7;
const SNAP_READY = 0.3;
const DEAD_ZONE = 0.15;
const RUN_FROM = 0.95;
/** The places of sticks and buttons in a controller (WebXR's "xr-standard" order). */
const STICK_X = 2;
const STICK_Y = 3;
const BUTTON = { stick: 3, lower: 4, upper: 5 } as const;

const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, -1);
const LASER = '#ffffff';
const LASER_AIMED = '#f0876a';

export interface VrEvents {
  onStart: () => void;
  onEnd: () => void;
  /** A trigger was pressed. */
  onSelect: () => void;
  /** To the left if positive, in radians. */
  onTurn: (angle: number) => void;
  onFly: () => void;
  onNight: () => void;
  onMenu: () => void;
}

interface Hand {
  space: THREE.Object3D;
  laser: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  source: XRInputSource | null;
}

/** The game in a headset: the view (from behind, or the player's own), the controllers, and their lasers. */
export class VrMode {
  /** Moves the headset and the controllers through the world. The camera is in it, at the origin when out of VR. */
  readonly rig = new THREE.Group();
  /** Where the head looks, around Y: forward for the player. */
  headYaw = 0;
  firstPerson = false;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly input: InputManager;
  private readonly events: VrEvents;
  private readonly hands: Hand[];
  /** The hand whose laser counts: the last to press its trigger. */
  private pointing: Hand;
  /** The head's place when the view was last centered, in the headset's own space. */
  private readonly homeHead = new THREE.Vector3();
  private homeYaw = 0;
  private needsCentering = true;
  /** The head now, in the headset's own space. */
  readonly head = { position: new THREE.Vector3(), yaw: 0 };
  private height: number | null = null;
  private canTurn = true;
  private readonly pressed = new Set<string>();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, input: InputManager, events: VrEvents) {
    this.renderer = renderer;
    this.input = input;
    this.events = events;
    scene.add(this.rig);
    this.rig.add(camera);
    const { xr } = renderer;
    xr.enabled = true;
    xr.setReferenceSpaceType('local');
    xr.addEventListener('sessionstart', () => this.start());
    xr.addEventListener('sessionend', () => this.end());
    this.hands = [0, 1].map((index) => this.createHand(index));
    this.pointing = this.hands[0];
  }

  static async isSupported(): Promise<boolean> {
    return (await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false)) ?? false;
  }

  get presenting(): boolean {
    return this.renderer.xr.isPresenting;
  }

  /** Enters VR (only after a press), or leaves it. */
  async toggle() {
    if (this.presenting) return this.leave();
    const session = await navigator.xr!.requestSession('immersive-vr');
    await this.renderer.xr.setSession(session);
  }

  async leave() {
    await this.renderer.xr.getSession()?.end();
  }

  /** From behind, or through the plushie's eyes. */
  changeView() {
    this.firstPerson = !this.firstPerson;
    this.center();
  }

  /** The head's place now becomes the middle. */
  center() {
    this.needsCentering = true;
  }

  /** Along the laser. */
  aim(raycaster: THREE.Raycaster) {
    const { space } = this.pointing;
    space.updateWorldMatrix(true, false);
    raycaster.ray.origin.setFromMatrixPosition(space.matrixWorld);
    raycaster.ray.direction.copy(AHEAD).transformDirection(space.matrixWorld);
  }

  /** `aimed`: the laser is on something to press. */
  showLaser(length: number, aimed: boolean) {
    for (const hand of this.hands) {
      hand.laser.visible = hand === this.pointing && hand.source !== null;
      hand.laser.scale.z = length;
      hand.laser.material.color.set(aimed ? LASER_AIMED : LASER);
    }
  }

  /** The hand of that side, if its controller is there. */
  hand(side: XRHandedness): THREE.Object3D | null {
    return this.hands.find(({ source }) => source?.handedness === side)?.space ?? null;
  }

  readControllers() {
    for (const { source } of this.hands) {
      if (!source?.gamepad) continue;
      const { axes, buttons } = source.gamepad;
      const [x, y] = [axes[STICK_X] ?? 0, axes[STICK_Y] ?? 0];
      const isDown = (button: number) => buttons[button]?.pressed ?? false;
      if (source.handedness === 'left') this.readLeft(x, y, isDown);
      else if (source.handedness === 'right') this.readRight(x, isDown);
    }
  }

  /** `yaw`: the direction of the view before the head turns it. */
  update(deltaTime: number, frame: XRFrame, feet: THREE.Vector3, yaw: number, physics: PhysicsSystem) {
    const space = this.renderer.xr.getReferenceSpace();
    const pose = space && frame.getViewerPose(space);
    if (pose) this.readHead(pose.transform);
    const rigYaw = yaw - this.homeYaw;
    this.rig.rotation.set(0, rigYaw, 0);
    const eyes = this.eyes(deltaTime, feet, yaw, physics);
    this.rig.position.copy(eyes).sub(this.homeHead.clone().applyAxisAngle(UP, rigYaw));
    this.rig.updateMatrixWorld(true);
    this.headYaw = rigYaw + this.head.yaw;
  }

  private start() {
    this.needsCentering = true;
    this.height = null;
    this.events.onStart();
  }

  private end() {
    this.rig.position.set(0, 0, 0);
    this.rig.rotation.set(0, 0, 0);
    this.pressed.clear();
    this.input.setStick(0, 0);
    for (const action of ['run', 'jump', 'down'] as const) this.input.release(action);
    this.events.onEnd();
  }

  private createHand(index: number): Hand {
    const space = this.renderer.xr.getController(index);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.14),
      new THREE.MeshLambertMaterial({ color: 0x2f7fb8 })
    );
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), AHEAD]);
    const laser = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: LASER }));
    space.add(grip, laser);
    this.rig.add(space);
    const hand: Hand = { space, laser, source: null };
    space.addEventListener('connected', ({ data }) => {
      hand.source = data;
      if (data.handedness === 'right') this.pointing = hand;
    });
    space.addEventListener('disconnected', () => (hand.source = null));
    space.addEventListener('select', () => {
      this.pointing = hand;
      this.events.onSelect();
    });
    return hand;
  }

  private readHead({ position, orientation }: XRRigidTransform) {
    const { x, y, z } = position;
    this.head.position.set(x, y, z);
    const { x: qx, y: qy, z: qz, w } = orientation;
    const ahead = AHEAD.clone().applyQuaternion(new THREE.Quaternion(qx, qy, qz, w));
    this.head.yaw = Math.atan2(-ahead.x, -ahead.z);
    if (!this.needsCentering) return;
    this.needsCentering = false;
    this.homeHead.copy(this.head.position);
    this.homeYaw = this.head.yaw;
  }

  /** Where the eyes are with the head where it was centered. */
  private eyes(deltaTime: number, feet: THREE.Vector3, yaw: number, physics: PhysicsSystem): THREE.Vector3 {
    const wanted = feet.y + (this.firstPerson ? PLAYER_HEIGHT : BEHIND_HEIGHT);
    if (this.height === null || this.firstPerson || Math.abs(wanted - this.height) > RISE_JUMP) this.height = wanted;
    this.height += (wanted - this.height) * (1 - Math.exp(-RISE_RATE * deltaTime));
    const eyes = new THREE.Vector3(feet.x, this.height, feet.z);
    if (this.firstPerson) return eyes;
    const backward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const wall = physics.raycastWorld(eyes, backward, BEHIND_DISTANCE + WALL_MARGIN);
    const distance = wall ? Math.max(MIN_BEHIND_DISTANCE, wall.distance - WALL_MARGIN) : BEHIND_DISTANCE;
    return eyes.addScaledVector(backward, distance);
  }

  /** Moves, flies, changes the time of day, and opens the menu. */
  private readLeft(x: number, y: number, isDown: (button: number) => boolean) {
    const length = Math.hypot(x, y);
    if (length > DEAD_ZONE) this.input.setStick(x, -y);
    else this.input.setStick(0, 0);
    if (length > RUN_FROM) this.input.hold('run');
    else this.input.release('run');
    if (this.wasPressed('fly', isDown(BUTTON.lower))) this.events.onFly();
    if (this.wasPressed('night', isDown(BUTTON.stick))) this.events.onNight();
    if (this.wasPressed('menu', isDown(BUTTON.upper))) this.events.onMenu();
  }

  /** Turns, jumps, and changes the view. */
  private readRight(x: number, isDown: (button: number) => boolean) {
    if (this.canTurn && Math.abs(x) > SNAP_AT) {
      this.canTurn = false;
      this.events.onTurn(-Math.sign(x) * SNAP_TURN);
    } else if (Math.abs(x) < SNAP_READY) {
      this.canTurn = true;
    }
    if (this.wasPressed('jump', isDown(BUTTON.lower))) this.input.hold('jump');
    if (!isDown(BUTTON.lower)) this.input.release('jump');
    if (isDown(BUTTON.upper)) this.input.hold('down');
    else this.input.release('down');
    if (this.wasPressed('view', isDown(BUTTON.stick))) this.changeView();
  }

  /** Whether a button now down was not just before. */
  private wasPressed(name: string, down: boolean): boolean {
    const isNew = down && !this.pressed.has(name);
    if (down) this.pressed.add(name);
    else this.pressed.delete(name);
    return isNew;
  }
}
