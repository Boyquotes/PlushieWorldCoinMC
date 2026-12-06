import type { Vector3 } from 'three';
import { CoinDrops, combinedWinners, type DroppedCoin, type WinnerSource } from '../../shared/CoinDrops.ts';
import { CoinRound, NEW_ROUND_MS } from '../../shared/CoinRound.ts';
import type { CoinField } from './CoinField.ts';

export interface HuntEvents {
  /** Someone took a static coin. */
  onTaken(coin: number): void;
  /** Someone took a falling arrival coin. */
  onDropTaken?(position: Vector3 | null): void;
  /** New coins began falling from the sky. */
  onDropsAdded?(fallingCount: number): void;
  /** The counts changed. */
  onCounts(): void;
  /** The last coin was taken. */
  onOver(): void;
  onNewRound(): void;
}

/** The coins of the round (static + falling arrival drops): touched by this player, taken by them or the others. */
export class CoinHunt implements WinnerSource {
  round = new CoinRound();
  readonly drops = new CoinDrops();
  private readonly field: CoinField;
  private readonly events: HuntEvents;
  /** Alone, this game says who took what; in a room, the relay does. */
  private claim: (coin: number) => void = () => {};
  private claimDrop: (id: number) => void = () => {};
  private alone = false;
  /** Asked for, and not answered yet. */
  private readonly claimed = new Set<number>();
  private readonly claimedDrops = new Set<number>();
  private newRoundTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSoloDrops = 0;

  constructor(field: CoinField, events: HuntEvents) {
    this.field = field;
    this.events = events;
  }

  get coinsLeft(): number {
    return this.round.coinsLeft + this.drops.coinsLeft;
  }

  get totalCoins(): number {
    return this.round.coinCount + this.drops.totalCount;
  }

  get isOver(): boolean {
    return this.round.isOver && this.drops.isOver;
  }

  countOf(playerId: string): number {
    return this.round.countOf(playerId) + this.drops.countOf(playerId);
  }

  winners(): { playerIds: string[]; coins: number } {
    return combinedWinners(this.round.taken, this.drops.taken);
  }

  /** A new hunt with that many static coins; then `playAlone` or `playInRoom` says who decides. */
  start(coinCount: number) {
    this.clearNewRoundTimer();
    this.pendingSoloDrops = 0;
    this.round = new CoinRound(coinCount);
    this.drops.restart();
    this.claimed.clear();
    this.claimedDrops.clear();
    this.field.fill(coinCount);
    this.field.clearDrops();
  }

  playAlone(playerId: string) {
    this.alone = true;
    this.claim = (coin) => this.take(coin, playerId);
    this.claimDrop = (id) => this.takeDrop(id, playerId);
    this.claimed.clear();
    this.claimedDrops.clear();
    if (this.isOver) this.scheduleNewRound();
  }

  playInRoom(
    taken: readonly [coin: number, playerId: string][],
    drops: readonly DroppedCoin[],
    takenDrops: readonly [id: number, playerId: string][],
    claim: (coin: number) => void,
    claimDrop: (id: number) => void
  ) {
    this.alone = false;
    this.claim = claim;
    this.claimDrop = claimDrop;
    for (const [coin, playerId] of taken) {
      this.round.take(coin, playerId);
      this.field.hide(coin);
    }
    this.drops.add(drops);
    this.field.addDrops(drops);
    for (const [id, playerId] of takenDrops) {
      this.drops.take(id, playerId);
      this.field.hideDrop(id);
    }
    const falling = drops.filter((coin) => coin.dropHeight > 0).length;
    if (falling > 0) this.events.onDropsAdded?.(falling);
    this.events.onCounts();
    if (this.isOver) this.events.onOver();
  }

  /** Solo mode: spawns 10–15 falling coins when the player starts or a bot arrives. */
  spawnArrivalDrops(): DroppedCoin[] {
    if (this.isOver) {
      this.pendingSoloDrops = Math.min(2, this.pendingSoloDrops + 1);
      return [];
    }
    const created = this.drops.spawnArrival(this.round.coinCount);
    if (created.length > 0) this.registerDropVisuals(created);
    return created;
  }

  /** Multiplayer: adds falling coins broadcast by the relay. */
  addDrops(coins: readonly DroppedCoin[]) {
    if (coins.length === 0) return;
    this.drops.add(coins);
    this.registerDropVisuals(coins);
  }

  /** Takes what this player touches. */
  update(feet: Vector3) {
    for (const coin of this.field.touchedFrom(feet)) {
      if (this.claimed.has(coin)) continue;
      this.claimed.add(coin);
      this.claim(coin);
    }
    for (const id of this.field.touchedDropsFrom(feet)) {
      if (this.claimedDrops.has(id)) continue;
      this.claimedDrops.add(id);
      this.claimDrop(id);
    }
  }

  take(coin: number, playerId: string) {
    if (!this.round.take(coin, playerId)) return;
    this.field.hide(coin);
    this.events.onTaken(coin);
    this.events.onCounts();
    this.checkOver();
  }

  takeDrop(id: number, playerId: string) {
    if (!this.drops.take(id, playerId)) return;
    const position = this.field.dropCenter(id);
    this.field.hideDrop(id);
    this.events.onDropTaken?.(position);
    this.events.onCounts();
    this.checkOver();
  }

  /** A player left: their coins are back in the world. */
  giveBack(playerId: string) {
    const over = this.isOver;
    for (const coin of this.round.giveBack(playerId, over)) {
      this.field.show(coin);
      this.claimed.delete(coin);
    }
    for (const id of this.drops.giveBack(playerId, over)) {
      this.field.showDrop(id);
      this.claimedDrops.delete(id);
    }
    this.events.onCounts();
  }

  restart() {
    this.clearNewRoundTimer();
    this.round.restart();
    this.drops.restart();
    this.claimed.clear();
    this.claimedDrops.clear();
    this.field.fill(this.round.coinCount);
    this.field.clearDrops();
    this.events.onCounts();
    this.events.onNewRound();

    if (this.alone && this.pendingSoloDrops > 0) {
      const pending = this.pendingSoloDrops;
      this.pendingSoloDrops = 0;
      for (let i = 0; i < pending; i++) this.spawnArrivalDrops();
    }
  }

  private registerDropVisuals(coins: readonly DroppedCoin[]) {
    this.field.addDrops(coins);
    const falling = coins.filter((coin) => coin.dropHeight > 0).length;
    if (falling > 0) this.events.onDropsAdded?.(falling);
    this.events.onCounts();
  }

  private checkOver() {
    if (!this.isOver) return;
    this.events.onOver();
    if (this.alone) this.scheduleNewRound();
  }

  private scheduleNewRound() {
    if (this.newRoundTimer !== null) return;
    this.newRoundTimer = setTimeout(() => {
      this.newRoundTimer = null;
      this.restart();
    }, NEW_ROUND_MS);
  }

  private clearNewRoundTimer() {
    if (this.newRoundTimer !== null) {
      clearTimeout(this.newRoundTimer);
      this.newRoundTimer = null;
    }
  }
}
