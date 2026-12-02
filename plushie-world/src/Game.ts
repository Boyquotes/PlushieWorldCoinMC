import * as THREE from 'three';
import { InputManager } from './input/InputManager.ts';
import { loadLinks, type Link } from './market/links.ts';
import { PriceFeed } from './market/PriceFeed.ts';
import type { NetworkManager } from './network/NetworkManager.ts';
import { PoseSender } from './network/PoseSender.ts';
import { PhysicsSystem } from './physics/PhysicsSystem.ts';
import { OrbitCamera } from './player/OrbitCamera.ts';
import { PlayerController } from './player/PlayerController.ts';
import { Plushie, loadPlushieModel, type PlushieModel } from './player/Plushie.ts';
import { RemotePlayer } from './player/RemotePlayer.ts';
import type { Hud } from './ui/Hud.ts';
import { PRICE_BOXES, SPAWN, type PriceBoxBlock } from './world/layout.ts';
import { LinkPanel } from './world/LinkPanel.ts';
import { LinkPicker } from './world/LinkPicker.ts';
import { PriceBox } from './world/PriceBox.ts';
import { buildWorld } from './world/World.ts';

/** The physics runs at this rate whatever the screen's, so everyone jumps as high. */
const STEP = 1 / 60;
/** After a longer pause (a hidden tab), the time beyond this is skipped. */
const MAX_FRAME_TIME = 0.1;
const MAX_PIXEL_RATIO = 2;
/** Below this, the player fell out of the world. */
const FALL_LIMIT = -20;
/** Players appear up to this far from the spawn point, so that they do not all stand in one place. */
const SPAWN_SPREAD = 2;

const UP = new THREE.Vector3(0, 1, 0);

/** The world with the player in it, and the other players of their room. */
export class Game {
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private readonly scene = new THREE.Scene();
  private readonly clock = new THREE.Clock();
  private readonly orbit = new OrbitCamera();
  private readonly input: InputManager;
  private readonly physics: PhysicsSystem;
  private readonly model: PlushieModel;
  private readonly hud: Hud;

  /** False behind the menu: the plushie stands there, and the keys do nothing. */
  private playing = false;
  private readonly player: PlayerController;
  private readonly plushie: Plushie;
  private readonly linkPicker: LinkPicker;
  /** Time not stepped yet, and where the player was before the last step: frames are drawn in between. */
  private unstepped = 0;
  private readonly previousFeet = new THREE.Vector3();

  private network: NetworkManager | null = null;
  private poseSender: PoseSender | null = null;
  private readonly remotePlayers = new Map<string, RemotePlayer>();

  static async load(container: HTMLElement, hud: Hud): Promise<Game> {
    const [physics, model] = await Promise.all([PhysicsSystem.create(), loadPlushieModel()]);
    return new Game(container, hud, physics, model);
  }

  private constructor(container: HTMLElement, hud: Hud, physics: PhysicsSystem, model: PlushieModel) {
    this.hud = hud;
    this.physics = physics;
    this.model = model;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.shadowMap.enabled = true;
    container.append(this.renderer.domElement);
    this.input = new InputManager(this.renderer.domElement);

    buildWorld(this.scene, physics);
    const linkPanels = PRICE_BOXES.map((block) => this.addPriceBox(block));
    this.linkPicker = new LinkPicker(linkPanels, physics);
    this.input.onClick = () => this.openAimedLink();

    this.player = new PlayerController(physics, spawnPoint());
    this.previousFeet.copy(this.player.feet);
    this.plushie = new Plushie(model);
    this.plushie.face(this.player.yaw, true);
    this.scene.add(this.plushie.object);

    this.resize();
    window.addEventListener('resize', () => this.resize());
    // The world behind the menu, until the game starts.
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** Starts playing: alone, or with the others of the room `network` is in. */
  start(network: NetworkManager | null) {
    if (network) this.connect(network);
    this.hud.show();
    this.showRoom();
    this.input.enable();
    this.playing = true;
  }

  /** A box with a coin's price, and the panel with its links. */
  private addPriceBox(block: PriceBoxBlock): LinkPanel {
    const { symbol, linksFacing } = block;
    const priceBox = new PriceBox(this.scene, this.physics, symbol, block);
    new PriceFeed(symbol, (price) => priceBox.show(price)).start();
    const linkPanel = new LinkPanel(this.scene, block, linksFacing);
    void loadLinks(symbol).then((links) => linkPanel.show(links));
    return linkPanel;
  }

  /** The link under the pointer, or in the middle of the screen; none behind the menu. */
  private aimedLink(): Link | null {
    if (!this.playing) return null;
    return this.linkPicker.pick(this.input.pointer, this.orbit.camera, this.player.feet);
  }

  /** Whether there was a link to open. */
  private openAimedLink(): boolean {
    const link = this.aimedLink();
    if (link) window.open(link.url, '_blank', 'noopener,noreferrer');
    return link !== null;
  }

  private connect(network: NetworkManager) {
    this.network = network;
    this.poseSender = new PoseSender((pose) => network.sendPose(pose));
    for (const peerId of network.peers) this.addRemotePlayer(peerId);
    network.setEvents({
      onPeerJoined: (peerId) => {
        this.addRemotePlayer(peerId);
        this.poseSender?.sendNow();
        this.showRoom();
      },
      onPeerLeft: (peerId) => {
        this.removeRemotePlayer(peerId);
        this.showRoom();
      },
      onPose: (peerId, pose) => this.remotePlayers.get(peerId)?.applyPose(pose),
      onConnectionLost: () => this.disconnect(),
    });
  }

  private disconnect() {
    this.network = null;
    this.poseSender = null;
    for (const peerId of [...this.remotePlayers.keys()]) this.removeRemotePlayer(peerId);
    this.hud.setAlone('Connection lost: you are now playing alone.');
  }

  private addRemotePlayer(peerId: string) {
    this.remotePlayers.set(peerId, new RemotePlayer(this.scene, this.physics, this.model));
  }

  private removeRemotePlayer(peerId: string) {
    this.remotePlayers.get(peerId)?.dispose();
    this.remotePlayers.delete(peerId);
  }

  private showRoom() {
    if (this.network) this.hud.setRoom(this.network.roomCode, this.remotePlayers.size + 1);
    else this.hud.setAlone('Playing alone');
  }

  private frame() {
    const deltaTime = Math.min(this.clock.getDelta(), MAX_FRAME_TIME);
    if (this.playing) this.stepPlayer(deltaTime);

    const feet = this.previousFeet.clone().lerp(this.player.feet, this.unstepped / STEP);
    this.plushie.object.position.copy(feet);
    this.plushie.setGait(this.player.gait);
    this.plushie.face(this.player.yaw);
    this.plushie.update(deltaTime);
    for (const remote of this.remotePlayers.values()) remote.update(deltaTime);
    this.poseSender?.update(deltaTime, { ...this.player.feet, yaw: this.player.yaw, gait: this.player.gait });

    this.orbit.update(deltaTime, feet, this.physics);
    this.renderer.domElement.style.cursor = this.aimedLink() ? 'pointer' : '';
    this.renderer.render(this.scene, this.orbit.camera);
  }

  private stepPlayer(deltaTime: number) {
    const look = this.input.takeLook();
    this.orbit.look(look.x, look.y);
    this.orbit.zoom(this.input.takeZoom());

    const direction = this.moveDirection();
    const run = this.input.isHeld('run');
    this.unstepped += deltaTime;
    while (this.unstepped >= STEP) {
      this.unstepped -= STEP;
      this.previousFeet.copy(this.player.feet);
      this.player.step(STEP, { direction, run, jump: this.input.takeJump() });
      this.physics.step(STEP);
    }
    if (this.player.feet.y < FALL_LIMIT) this.respawn();
  }

  /** The keys held, turned with the view. */
  private moveDirection(): THREE.Vector3 {
    const { x, y } = this.input.move;
    return new THREE.Vector3(x, 0, -y).normalize().applyAxisAngle(UP, this.orbit.yaw);
  }

  private respawn() {
    this.player.teleport(spawnPoint());
    this.previousFeet.copy(this.player.feet);
  }

  private resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.orbit.resize(window.innerWidth / window.innerHeight);
  }
}

function spawnPoint(): THREE.Vector3 {
  const spread = () => THREE.MathUtils.randFloatSpread(2 * SPAWN_SPREAD);
  return new THREE.Vector3(...SPAWN).add(new THREE.Vector3(spread(), 0.1, spread()));
}
