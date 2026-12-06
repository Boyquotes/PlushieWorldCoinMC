import * as THREE from 'three';
import { BOT_NAMES, BotAgent, type BotCoinTarget } from '../shared/BotAgent.ts';
import { BotSchedule } from '../shared/BotSchedule.ts';
import { DEFAULT_COIN_COUNT } from '../shared/CoinRound.ts';
import type { RoomPlayer } from '../shared/protocol.ts';
import { Sounds, volumeAt } from './audio/Sounds.ts';
import type { GameOptions } from './GameOptions.ts';
import { announcement } from './hunt/announcement.ts';
import { CoinField, coinCenter } from './hunt/CoinField.ts';
import { CoinHunt } from './hunt/CoinHunt.ts';
import { Confetti } from './hunt/Confetti.ts';
import { language } from './i18n/language.ts';
import { InputManager } from './input/InputManager.ts';
import { TouchControls } from './input/TouchControls.ts';
import { CircleBox } from './kiosk/CircleBox.ts';
import { Kiosk } from './kiosk/Kiosk.ts';
import { KioskPanel } from './kiosk/KioskPanel.ts';
import type { KioskEvents } from './kiosk/KioskSearch.ts';
import { fearGreedColor, followFearGreed } from './market/fearGreed.ts';
import { followCandles } from './market/candles.ts';
import { followCategories } from './market/categories.ts';
import { followCexDex } from './market/cexDex.ts';
import { loadChartList } from './market/charts.ts';
import { followCmc20 } from './market/cmc20.ts';
import { followDexLists } from './market/dex.ts';
import { followIndicators, totalsHourChange } from './market/indicators.ts';
import { followLiquidations } from './market/liquidations.ts';
import { followRwa } from './market/rwa.ts';
import { followMostVisited, followMovers, followRecentlyAdded, followTrending } from './market/trending.ts';
import { followWeather } from './market/weather.ts';
import type { NetworkManager } from './network/NetworkManager.ts';
import { PoseSender } from './network/PoseSender.ts';
import { PhysicsSystem } from './physics/PhysicsSystem.ts';
import { Flashlight } from './player/Flashlight.ts';
import { OrbitCamera } from './player/OrbitCamera.ts';
import { PlayerController } from './player/PlayerController.ts';
import { Plushie, loadPlushieModel, type PlushieModel } from './player/Plushie.ts';
import { RemotePlayer } from './player/RemotePlayer.ts';
import { PauseMenu } from './pause/PauseMenu.ts';
import { Settings, type SettingValues } from './settings/Settings.ts';
import { CreditMeter } from './ui/CreditMeter.ts';
import { FlashlightButton } from './ui/FlashlightButton.ts';
import { FlyButton } from './ui/FlyButton.ts';
import { FpsMeter } from './ui/FpsMeter.ts';
import type { Hud } from './ui/Hud.ts';
import { FullscreenButton } from './ui/FullscreenButton.ts';
import { IS_TOUCH } from './ui/touch.ts';
import { SoundButton } from './ui/SoundButton.ts';
import { CandleBoard } from './world/CandleBoard.ts';
import { CategoryBoard } from './world/CategoryBoard.ts';
import { CexDexBoard } from './world/CexDexBoard.ts';
import { ChartBoard } from './world/ChartBoard.ts';
import { Cmc20Board } from './world/Cmc20Board.ts';
import { DexBoard } from './world/DexBoard.ts';
import { CoinStand } from './world/CoinStand.ts';
import { GuideBoard } from './world/GuideBoard.ts';
import { IndicatorBoard } from './world/IndicatorBoard.ts';
import { LiquidationBoard } from './world/LiquidationBoard.ts';
import { MostVisitedBoard } from './world/MostVisitedBoard.ts';
import { MoversBoard } from './world/MoversBoard.ts';
import { RecentlyAddedBoard } from './world/RecentlyAddedBoard.ts';
import { RwaBoard } from './world/RwaBoard.ts';
import { COIN_PLACES } from './world/coinPlaces.ts';
import { INDICATOR_BOARDS, PRICE_BOXES, SPAWN, circleBlock } from './world/layout.ts';
import type { Press } from './world/Pressable.ts';
import { PressPicker } from './world/PressPicker.ts';
import { Sky } from './world/Sky.ts';
import { SocialsBoard } from './world/SocialsBoard.ts';
import { TrendingBoard } from './world/TrendingBoard.ts';
import { Portico } from './world/Portico.ts';
import { buildWorld } from './world/World.ts';
import { VrButton } from './vr/VrButton.ts';
import { VrHud } from './vr/VrHud.ts';
import { VrKiosk } from './vr/VrKiosk.ts';
import { VrMenu } from './vr/VrMenu.ts';
import type { ButtonBoard } from './vr/ButtonBoard.ts';
import { VrMode } from './vr/VrMode.ts';
import { showNight } from './ui/night.ts';

/** The physics runs at this rate whatever the screen's, so everyone jumps as high. */
const STEP = 1 / 60;
/** After a longer pause (a hidden tab), the time beyond this is skipped. */
const MAX_FRAME_TIME = 0.1;
/** Less on phones and tablets, whose screens have many small pixels and whose graphics are slower. */
const MAX_PIXEL_RATIO = IS_TOUCH ? 1.5 : 2;
/** Below this, the player fell out of the world. */
const FALL_LIMIT = -20;
/** This player's id while in no room. */
const ALONE_ID = 'alone';
/** Players appear up to this far from the spawn point, so that they do not all stand in one place. */
const SPAWN_SPREAD = 2;

/** The VR laser's, on nothing. */
const LASER_LENGTH = 10;

const UP = new THREE.Vector3(0, 1, 0);

/** The world with the player in it, and the other players of their room. */
export class Game {
  private readonly container: HTMLElement;
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private readonly scene = new THREE.Scene();
  private readonly clock = new THREE.Clock();
  private readonly orbit = new OrbitCamera();
  private readonly input: InputManager;
  private readonly touchControls: TouchControls;
  private readonly physics: PhysicsSystem;
  private readonly model: PlushieModel;
  private readonly hud: Hud;

  /** False behind the menu: the plushie stands there, and the keys do nothing. */
  private playing = false;
  private readonly player: PlayerController;
  private readonly plushie: Plushie;
  /** None behind the menu. */
  private readonly coinStands: readonly CoinStand[];
  private readonly pressPicker: PressPicker;
  private readonly kiosk: Kiosk;
  private readonly kioskPanel: KioskPanel;
  private circleBox: CircleBox | null = null;
  /** The stand made for the circle, when its coin has none in the world. */
  private circleStand: CoinStand | null = null;
  private readonly vr: VrMode;
  private readonly vrHud: VrHud;
  private readonly vrKiosk: VrKiosk;
  private readonly vrMenu: VrMenu;
  /** Where the player points: with the mouse, the middle of the screen, or a VR controller. */
  private readonly raycaster = new THREE.Raycaster();
  private debug = false;
  private readonly sounds = new Sounds();
  private readonly settings = new Settings();
  private readonly sky = new Sky(this.scene);
  private readonly flashlight = new Flashlight(this.scene);
  private readonly headlampPos = new THREE.Vector3();
  private readonly flashlightButton: FlashlightButton;
  private readonly pauseMenu: PauseMenu;
  private readonly coinField: CoinField;
  private readonly hunt: CoinHunt;
  private readonly confetti: Confetti;
  private readonly fpsMeter = new FpsMeter();
  private readonly creditMeter = new CreditMeter();
  private readonly flyButton = new FlyButton((flying) => {
    this.player.flying = flying;
    this.touchControls.setFlying(flying);
  });
  /** Time not stepped yet, and where the player was before the last step: frames are drawn in between. */
  private unstepped = 0;
  private readonly previousFeet = new THREE.Vector3();

  private connectionLost = false;
  private network: NetworkManager | null = null;
  private poseSender: PoseSender | null = null;
  private selfId = ALONE_ID;
  private selfName = '';
  private readonly remotePlayers = new Map<string, RemotePlayer>();
  private soloBotSchedule: BotSchedule | null = null;
  private soloBot: BotAgent | null = null;
  private soloBotNameIndex = Math.floor(Math.random() * BOT_NAMES.length);

  static async load(container: HTMLElement, hud: Hud): Promise<Game> {
    const [physics, model] = await Promise.all([PhysicsSystem.create(), loadPlushieModel()]);
    return new Game(container, hud, physics, model);
  }

  private constructor(container: HTMLElement, hud: Hud, physics: PhysicsSystem, model: PlushieModel) {
    this.container = container;
    this.hud = hud;
    this.physics = physics;
    this.model = model;

    this.renderer.shadowMap.enabled = true;
    container.append(this.renderer.domElement);
    this.input = new InputManager(this.renderer.domElement);

    this.touchControls = new TouchControls(this.input, this.renderer.domElement);

    const ground = buildWorld(this.scene, physics);
    const portico = new Portico(this.scene, physics);
    const guideBoard = new GuideBoard(this.scene, physics);
    const socialsBoard = new SocialsBoard(this.scene, physics);
    followFearGreed((index) => {
      portico.show(index);
      guideBoard.showFearGreed(index.value);
      ground.color.set(fearGreedColor(index.value));
    });
    followWeather((weather, change) => {
      this.sky.setWeather(weather);
      guideBoard.showWeather(weather, change);
    });
    const indicatorBoards = INDICATOR_BOARDS.map((place) => new IndicatorBoard(this.scene, physics, place));
    followIndicators((indicators) => {
      indicatorBoards.forEach((board) => board.show(indicators));
      const hourChange = totalsHourChange(indicators);
      model.hornLight.setHourChange(hourChange);
      guideBoard.showHourChange(hourChange);
    });
    const liquidationBoard = new LiquidationBoard(this.scene, physics);
    followLiquidations((liquidations) => liquidationBoard.show(liquidations));
    const cmc20Board = new Cmc20Board(this.scene, physics);
    followCmc20((weights) => cmc20Board.show(weights));
    const cexDexBoard = new CexDexBoard(this.scene, physics);
    followCexDex((volumes) => cexDexBoard.show(volumes));
    const categoryBoard = new CategoryBoard(this.scene, physics);
    followCategories((categories) => categoryBoard.show(categories));
    // At the far end: the lists of the plans above basic, plus RWA.
    const candleBoard = new CandleBoard(this.scene, physics);
    followCandles((candles) => candleBoard.show(candles));
    const mostVisitedBoard = new MostVisitedBoard(this.scene, physics);
    followMostVisited((coins) => mostVisitedBoard.show(coins));
    const trendingBoard = new TrendingBoard(this.scene, physics);
    followTrending((coins) => trendingBoard.show(coins));
    const moversBoard = new MoversBoard(this.scene, physics);
    followMovers((movers) => moversBoard.show(movers));
    const recentlyAddedBoard = new RecentlyAddedBoard(this.scene, physics);
    followRecentlyAdded((coins) => recentlyAddedBoard.show(coins));
    const dexBoard = new DexBoard(this.scene, physics);
    followDexLists((lists) => dexBoard.show(lists));
    const rwaBoard = new RwaBoard(this.scene, physics);
    followRwa((assets) => rwaBoard.show(assets));
    this.coinStands = PRICE_BOXES.map((block) => new CoinStand(physics, block));
    this.scene.add(...this.coinStands.map(({ object }) => object));
    this.pressPicker = new PressPicker([guideBoard, socialsBoard, categoryBoard, ...this.coinStands.map(({ linkPanel }) => linkPanel)], physics);
    void this.addCharts();
    this.kiosk = new Kiosk(this.scene, physics);
    const kioskEvents: KioskEvents = {
      onOpen: () => this.input.disable(),
      onClose: () => this.input.enable(),
      onChoose: (coinId) => this.chooseBox(coinId),
      onRemove: () => this.chooseBox(null),
    };
    this.kioskPanel = new KioskPanel(kioskEvents);
    this.input.onClick = () => void (this.pressAimed() ?? this.openAimedKiosk());

    this.pauseMenu = new PauseMenu(this.settings, {
      onOpen: () => this.input.disable(),
      onClose: () => this.input.enable(),
      onLeave: () => window.location.reload(),
    });
    this.input.onMouseFreed = () => this.pauseMenu.open();

    this.vr = new VrMode(this.renderer, this.scene, this.orbit.camera, this.input, {
      onStart: () => this.enterVr(),
      onEnd: () => this.leaveVr(),
      onSelect: () => this.pressInVr(),
      onTurn: (angle) => (this.orbit.yaw += angle),
      onFly: () => this.flyButton.toggle(),
      onMenu: () => this.toggleVrMenu(),
      onNight: () => this.settings.change({ night: !this.settings.values.night }),
    });
    this.vrHud = new VrHud(this.orbit.camera);
    this.vrKiosk = new VrKiosk(this.vr.rig, kioskEvents);
    new FullscreenButton();
    const soundButton = new SoundButton(this.sounds);
    this.flashlightButton = new FlashlightButton((lit) => {
      this.flashlight.setLit(lit);
      this.plushie?.setHeadlamp(this.settings.values.night, lit);
      this.vrMenu?.refresh();
    });
    this.vrMenu = new VrMenu(this.vr.rig, this.settings, {
      onOpen: () => this.input.disable(),
      onClose: () => this.input.enable(),
      isMuted: () => soundButton.isMuted,
      onMute: () => soundButton.toggle(),
      isFlashlightOn: () => this.flashlightButton.isLit,
      onFlashlight: () => this.flashlightButton.toggle(),
      onCenter: () => this.vr.center(),
      isFirstPerson: () => this.vr.firstPerson,
      onChangeView: () => this.vr.changeView(),
      onLeaveVr: () => void this.vr.leave(),
      onLeaveGame: () => window.location.reload(),
    });
    new VrButton(VrMode.isSupported(), () => void this.vr.toggle().catch(console.error));

    this.player = new PlayerController(physics, spawnPoint());
    this.previousFeet.copy(this.player.feet);
    this.plushie = new Plushie(model, this.sounds);
    this.plushie.object.position.copy(this.player.feet);
    this.plushie.face(this.player.yaw, true);
    this.flashlight.follow(this.plushie.object, this.plushie.headlampOrigin(this.headlampPos));
    this.scene.add(this.plushie.object);

    this.confetti = new Confetti(this.scene);
    this.coinField = new CoinField(this.scene);
    this.coinField.loadLogos();
    this.hunt = new CoinHunt(this.coinField, {
      onTaken: (coin) => this.sounds.coin(volumeAt(coinCenter(coin).distanceTo(this.player.feet))),
      onDropTaken: (position) =>
        this.sounds.coin(position ? volumeAt(position.distanceTo(this.player.feet)) : 1),
      onDropsAdded: () => this.sounds.coinShower(),
      onCounts: () => this.showCoins(),
      onOver: () => this.celebrate(),
      onNewRound: () => this.hud.announce(''),
    });

    // Behind the menu.
    this.coinField.fill(DEFAULT_COIN_COUNT);

    this.settings.follow((values) => this.applySettings(values));
    this.resize();
    new ResizeObserver(() => this.resize()).observe(container);
    // The world behind the menu, until the game starts.
    this.renderer.setAnimationLoop((_time, xrFrame) => this.frame(xrFrame));
  }

  /** Starts playing: alone, or with the others of the room `network` is in. */
  start(network: NetworkManager | null, { name, coinCount, debug }: GameOptions) {
    // In a room, the name may have got a number: another player had it.
    const ownName = (name && network?.self.name) || name;
    this.selfName = ownName;
    this.sounds.enable();
    this.debug = debug;
    if (debug) {
      this.flyButton.show();
      this.creditMeter.show();
    }
    this.showFps();
    this.hunt.start(network?.coinCount ?? coinCount);
    if (network) {
      this.connect(network);
    } else {
      this.hunt.playAlone(ALONE_ID);
      this.hunt.spawnArrivalDrops();
      this.startSoloBotSchedule();
    }
    this.hud.show();
    language.follow(({ messages }) => {
      this.hud.setName(ownName || messages.you);
      this.showRoom();
      this.showCoins();
      if (this.hunt.isOver) this.announceWinner();
    });
    this.input.enable();
    this.playing = true;
  }

  private applySettings(values: Readonly<SettingValues>) {
    this.sky.setNight(values.night);
    showNight(values.night);
    this.flashlightButton.setNight(values.night);
    this.plushie.setHeadlamp(values.night, this.flashlightButton.isLit);
    this.sky.setShadows(values.shadows);
    this.flashlight.setShadows(values.shadows);
    this.sky.setViewDistance(values.viewDistance);
    this.orbit.setFieldOfView(values.fieldOfView);
    this.orbit.lookSpeed = values.lookSpeed / 100;
    this.sounds.setVolumes({
      master: values.masterVolume / 100,
      steps: values.stepVolume / 100,
      coins: values.coinVolume / 100,
      music: values.musicVolume / 100,
    });
    this.applySharpness();
    this.showFps();
  }

  /** The headset has its own. */
  private applySharpness() {
    if (this.vr.presenting) return;
    const full = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio((full * this.settings.values.sharpness) / 100);
  }

  private showFps() {
    this.fpsMeter.setShown(this.debug || this.settings.values.showFps);
  }

  /** A billboard for each coin that has a chart with the API's plan. */
  private async addCharts() {
    const { coinIds, periods } = await loadChartList();
    if (periods.length === 0) return;
    for (const block of PRICE_BOXES.filter(({ id }) => coinIds.includes(id))) {
      this.pressPicker.add(new ChartBoard(this.scene, this.physics, block, periods));
    }
  }

  private aim(): THREE.Raycaster {
    const { camera } = this.orbit;
    if (this.vr.presenting) this.vr.aim(this.raycaster);
    else this.raycaster.setFromCamera(this.input.pointer, camera);
    this.raycaster.camera = camera;
    return this.raycaster;
  }

  /** The button pointed at, on a panel; none behind the menu. */
  private aimedPress(): Press | null {
    if (!this.playing) return null;
    return this.pressPicker.pick(this.aim(), this.player.feet);
  }

  /** Opens its page, or does what it is for. */
  private pressAimed(): Press | null {
    const press = this.aimedPress();
    press?.run?.();
    if (press?.url) window.open(press.url, '_blank', 'noopener,noreferrer');
    return press;
  }

  /** Pressing the kiosk opens it, from as near as the key does. */
  private isKioskAimed(): boolean {
    const near = this.playing && this.kiosk.isNear(this.player.feet);
    return near && this.kiosk.isAt(this.aim());
  }

  private openAimedKiosk(): boolean {
    const aimed = this.isKioskAimed();
    if (aimed && this.vr.presenting) this.vrKiosk.open(this.vr.head);
    else if (aimed) this.kioskPanel.open();
    return aimed;
  }

  private enterVr() {
    this.kioskPanel.close();
    this.pauseMenu.close();
    this.input.capturesMouse = false;
    document.exitPointerLock?.();
  }

  private leaveVr() {
    this.openBoard()?.close();
    this.vrHud.hide();
    this.input.capturesMouse = !IS_TOUCH;
    this.showSelf(true);
    this.applySharpness();
    this.resize();
  }

  /** The trigger: a button of the board, a link, or the kiosk. */
  private pressInVr() {
    const board = this.openBoard();
    if (board) {
      board.aim(this.aim());
      board.press();
      return;
    }
    const press = this.pressAimed();
    if (!press) this.openAimedKiosk();
    // The page that opens can only be seen out of VR.
    else if (press.url) void this.vr.leave();
  }

  /** The board before the player in VR, if there is one. */
  private openBoard(): ButtonBoard | null {
    return [this.vrKiosk, this.vrMenu].find(({ isOpen }) => isOpen) ?? null;
  }

  private toggleVrMenu() {
    const board = this.openBoard();
    if (board) board.close();
    else if (this.playing) this.vrMenu.open(this.vr.head);
  }

  /** The player's own plushie, unseen when they see through its eyes. */
  private showSelf(shown: boolean) {
    this.plushie.object.visible = shown;
    this.flashlight.setShowBeam(shown);
  }

  /** A player chose the box to have in the circle, or none: all those of the room see it. */
  private chooseBox(coinId: number | null) {
    if (this.network) this.network.chooseBox(coinId);
    else this.showBox(coinId);
  }

  /** This coin's box comes into the circle: a copy of its stand, or else one made for it. Null: it stays empty. */
  private showBox(coinId: number | null) {
    this.removeBox();
    if (coinId === null) return;
    const stand = this.coinStands.find(({ block }) => block.id === coinId);
    if (stand) {
      this.circleBox = CircleBox.copyOf(this.scene, this.physics, stand);
    } else {
      this.circleStand = new CoinStand(null, circleBlock(coinId));
      this.circleBox = CircleBox.fromSky(this.scene, this.physics, this.circleStand);
    }
    const { linkPanel } = stand ?? this.circleStand!;
    this.pressPicker.setCircleStand({ object: this.circleBox.object, panel: linkPanel });
    this.setBoxRemovable(true);
  }

  private removeBox() {
    this.circleBox?.remove();
    this.circleBox = null;
    this.circleStand?.dispose();
    this.circleStand = null;
    this.pressPicker.setCircleStand(null);
    this.setBoxRemovable(false);
  }

  private setBoxRemovable(removable: boolean) {
    this.kioskPanel.setRemovable(removable);
    this.vrKiosk.setRemovable(removable);
  }

  private connect(network: NetworkManager) {
    this.network = network;
    this.selfId = network.self.peerId;
    this.poseSender = new PoseSender((pose) => network.sendPose(pose));
    for (const player of network.others) this.addRemotePlayer(player);
    this.hunt.playInRoom(
      network.coins,
      network.drops,
      network.takenDrops,
      (coin) => network.takeCoin(coin),
      (id) => network.takeDrop(id)
    );
    this.showBox(network.box);
    network.setEvents({
      onPeerJoined: (player) => {
        this.addRemotePlayer(player);
        this.poseSender?.sendNow();
        this.showRoom();
      },
      onPeerLeft: (peerId) => {
        this.removeRemotePlayer(peerId);
        this.hunt.giveBack(peerId);
        this.showRoom();
      },
      onPose: (peerId, pose) => this.remotePlayers.get(peerId)?.applyPose(pose, this.player.feet),
      onCoinTaken: (coin, peerId) => this.hunt.take(coin, peerId),
      onCoinsDropped: (coins) => this.hunt.addDrops(coins),
      onDropTaken: (id, peerId) => this.hunt.takeDrop(id, peerId),
      onNewRound: () => this.hunt.restart(),
      onBox: (coinId) => this.showBox(coinId),
      onConnectionLost: () => this.disconnect(),
    });
  }

  private disconnect() {
    this.network = null;
    this.poseSender = null;
    for (const peerId of [...this.remotePlayers.keys()]) {
      this.removeRemotePlayer(peerId);
      this.hunt.giveBack(peerId);
    }
    this.hunt.playAlone(this.selfId);
    this.startSoloBotSchedule();
    this.connectionLost = true;
    this.showRoom();
  }

  private startSoloBotSchedule() {
    this.soloBotSchedule?.stop();
    this.soloBotSchedule = new BotSchedule({
      onSpawn: () => this.spawnSoloBot(),
      onDespawn: () => this.despawnSoloBot(),
    });
    this.soloBotSchedule.setRealPlayerCount(1);
  }

  private spawnSoloBot() {
    if (this.network || this.soloBot) return;
    let name = BOT_NAMES[this.soloBotNameIndex++ % BOT_NAMES.length];
    if (name.toLowerCase() === this.selfName.toLowerCase()) {
      name = BOT_NAMES[this.soloBotNameIndex++ % BOT_NAMES.length];
    }
    const bot = new BotAgent(`solo-bot-${this.soloBotNameIndex}`, name);
    this.soloBot = bot;
    this.addRemotePlayer({ peerId: bot.peerId, name: bot.name });
    this.remotePlayers.get(bot.peerId)?.applyPose(bot.pose, this.player.feet);
    this.hunt.spawnArrivalDrops();
    this.showPlayers();
  }

  private despawnSoloBot() {
    const bot = this.soloBot;
    if (!bot) return;
    this.soloBot = null;
    this.removeRemotePlayer(bot.peerId);
    this.hunt.giveBack(bot.peerId);
    this.showPlayers();
  }

  private stepSoloBot(deltaTime: number) {
    const bot = this.soloBot;
    if (!bot) return;
    const targets: BotCoinTarget[] = [];
    for (let coin = 0; coin < this.hunt.round.coinCount; coin++) {
      if (this.hunt.round.isTaken(coin)) continue;
      const [x, y, z] = COIN_PLACES[coin];
      targets.push({ kind: 'static', id: coin, x, y, z });
    }
    for (const drop of this.hunt.drops.uncollected) {
      targets.push({
        kind: 'drop',
        id: drop.id,
        x: drop.x,
        y: drop.y,
        z: drop.z,
        airborne: this.coinField.isDropAirborne(drop.id),
      });
    }
    const touched = bot.step(deltaTime, targets);
    this.remotePlayers.get(bot.peerId)?.applyPose(bot.pose, this.player.feet);
    for (const hit of touched) {
      if (hit.kind === 'static') this.hunt.take(hit.id, bot.peerId);
      else this.hunt.takeDrop(hit.id, bot.peerId);
    }
  }

  private addRemotePlayer({ peerId, name }: RoomPlayer) {
    this.remotePlayers.set(peerId, new RemotePlayer(name, this.scene, this.physics, this.model, this.sounds));
  }

  private removeRemotePlayer(peerId: string) {
    this.remotePlayers.get(peerId)?.dispose();
    this.remotePlayers.delete(peerId);
  }

  private showRoom() {
    if (this.network) this.hud.setRoom(this.network.roomCode, this.remotePlayers.size + 1);
    else this.hud.setAlone(this.connectionLost ? language.messages.connectionLost : language.messages.alone);
    this.showPlayers();
  }

  private showCoins() {
    const mine = this.hunt.countOf(this.selfId);
    for (const [peerId, remote] of this.remotePlayers) remote.setCoins(this.hunt.countOf(peerId));
    this.hud.setCoins(mine, this.hunt.coinsLeft, this.hunt.totalCoins);
    this.showPlayers();
  }

  private showPlayers() {
    const players = [
      { id: this.selfId, name: this.selfName || language.messages.you, coins: this.hunt.countOf(this.selfId), isSelf: true },
      ...[...this.remotePlayers].map(([id, remote]) => ({ id, name: remote.name, coins: this.hunt.countOf(id) })),
    ];
    this.hud.setPlayers(players);
  }

  /** The last coin was taken. */
  private celebrate() {
    this.announceWinner();
    this.confetti.start(this.player.feet);
    this.sounds.victory();
  }

  private announceWinner() {
    this.hud.announce(announcement(this.hunt, this.selfId, (id) => this.remotePlayers.get(id)?.name ?? null));
  }

  /** `xrFrame`: in VR only. */
  private frame(xrFrame?: XRFrame) {
    const elapsed = this.clock.getDelta();
    this.fpsMeter.update(elapsed);
    const deltaTime = Math.min(elapsed, MAX_FRAME_TIME);
    if (this.vr.presenting) this.vr.readControllers();
    if (this.playing) this.stepPlayer(deltaTime);
    if (this.playing) this.stepSoloBot(deltaTime);

    const feet = this.previousFeet.clone().lerp(this.player.feet, this.unstepped / STEP);
    this.plushie.object.position.copy(feet);
    this.plushie.setGait(this.player.gait);
    this.plushie.face(this.player.yaw);
    this.plushie.setJumps(this.player.jumps, feet, this.player.lastJumpWasDouble);
    this.model.hornLight.update(deltaTime);
    this.plushie.update(deltaTime, feet);
    this.flashlight.follow(this.plushie.object, this.plushie.headlampOrigin(this.headlampPos));
    for (const remote of this.remotePlayers.values()) remote.update(deltaTime, feet);
    for (const stand of this.coinStands) stand.update(deltaTime);
    this.circleStand?.update(deltaTime);
    this.circleBox?.update(deltaTime, this.player.feet);
    this.sky.update(deltaTime);
    this.coinField.update(deltaTime);
    this.confetti.update(deltaTime, feet);
    this.sendPose(deltaTime);

    if (xrFrame && this.vr.presenting) {
      this.updateVr(deltaTime, xrFrame, feet);
    } else {
      this.orbit.update(deltaTime, feet, this.physics);
      this.hud.setAimed(this.aimedPress() !== null || this.isKioskAimed());
    }
    this.renderer.render(this.scene, this.orbit.camera);
  }

  private updateVr(deltaTime: number, xrFrame: XRFrame, feet: THREE.Vector3) {
    this.vr.update(deltaTime, xrFrame, feet, this.orbit.yaw, this.physics);
    this.showSelf(!this.vr.firstPerson);
    const board = this.openBoard();
    this.vrHud.update(this.hud.text, this.debug, this.vr.hand('left'), board !== null);
    const raycaster = this.aim();
    const { origin, direction } = raycaster.ray;
    const wall = this.physics.raycastWorld(origin, direction, LASER_LENGTH)?.distance ?? LASER_LENGTH;
    if (board) {
      const distance = board.aim(raycaster);
      this.vr.showLaser(distance ?? wall, board.isButtonAimed);
    } else {
      this.vr.showLaser(wall, this.aimedPress() !== null || this.isKioskAimed());
    }
  }

  private stepPlayer(deltaTime: number) {
    const look = this.input.takeLook(deltaTime);
    this.orbit.look(look.x, look.y);
    this.orbit.zoom(this.input.takeZoom());

    const direction = this.moveDirection();
    const run = this.input.isHeld('run');
    const { climb } = this.input;
    this.unstepped += deltaTime;
    while (this.unstepped >= STEP) {
      this.unstepped -= STEP;
      this.previousFeet.copy(this.player.feet);
      this.player.step(STEP, { direction, run, jump: this.input.takeJump(), climb });
      this.physics.step(STEP);
    }
    if (this.player.feet.y < FALL_LIMIT) this.respawn();
    this.hunt.update(this.player.feet);
    this.kioskPanel.setNear(this.kiosk.isNear(this.player.feet));
  }

  private sendPose(deltaTime: number) {
    const { feet, yaw, gait, jumps } = this.player;
    const flashlight = this.flashlightButton.isEnabled;
    this.poseSender?.update(deltaTime, { x: feet.x, y: feet.y, z: feet.z, yaw, gait, jumps, flashlight });
  }

  /** The keys held, turned with the view. */
  private moveDirection(): THREE.Vector3 {
    const { x, y } = this.input.move;
    return new THREE.Vector3(x, 0, -y).clampLength(0, 1).applyAxisAngle(UP, this.vr.presenting ? this.vr.headYaw : this.orbit.yaw);
  }

  private respawn() {
    this.player.teleport(spawnPoint());
    this.previousFeet.copy(this.player.feet);
  }

  private resize() {
    // The headset has its own size.
    if (this.vr.presenting) return;
    // Of the screen, rather than of the page: browsers sometimes make the page larger.
    const { clientWidth, clientHeight } = this.container;
    this.renderer.setSize(clientWidth, clientHeight);
    this.orbit.resize(clientWidth / clientHeight);
  }
}

function spawnPoint(): THREE.Vector3 {
  const spread = () => THREE.MathUtils.randFloatSpread(2 * SPAWN_SPREAD);
  return new THREE.Vector3(...SPAWN).add(new THREE.Vector3(spread(), 0.1, spread()));
}
