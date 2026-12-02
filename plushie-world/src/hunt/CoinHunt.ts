import type { Vector3 } from 'three';
import { CoinRound, NEW_ROUND_MS } from '../../shared/CoinRound.ts';
import type { CoinField } from './CoinField.ts';

export interface HuntEvents {
  /** Someone took a coin. */
  onTaken(coin: number): void;
  /** The counts changed. */
  onCounts(): void;
  /** The last coin was taken. */
  onOver(): void;
  onNewRound(): void;
}

/** The coins of the round: touched by this player, taken by them or the others. */
export class CoinHunt {
  round = new CoinRound();
  private readonly field: CoinField;
  private readonly events: HuntEvents;
  /** Alone, this game says who took what; in a room, the relay does. */
  private claim: (coin: number) => void = () => {};
  private alone = false;
  /** Asked for, and not answered yet. */
  private readonly claimed = new Set<number>();

  constructor(field: CoinField, events: HuntEvents) {
    this.field = field;
    this.events = events;
  }

  /** A new hunt with that many coins; then `playAlone` or `playInRoom` says who decides. */
  start(coinCount: number) {
    this.round = new CoinRound(coinCount);
    this.field.fill(coinCount);
  }

  playAlone(playerId: string) {
    this.alone = true;
    this.claim = (coin) => this.take(coin, playerId);
    this.claimed.clear();
    if (this.round.isOver) this.scheduleNewRound();
  }

  playInRoom(taken: readonly [coin: number, playerId: string][], claim: (coin: number) => void) {
    this.claim = claim;
    for (const [coin, playerId] of taken) {
      this.round.take(coin, playerId);
      this.field.hide(coin);
    }
    this.events.onCounts();
    if (this.round.isOver) this.events.onOver();
  }

  /** Takes what this player touches. */
  update(feet: Vector3) {
    for (const coin of this.field.touchedFrom(feet)) {
      if (this.claimed.has(coin)) continue;
      this.claimed.add(coin);
      this.claim(coin);
    }
  }

  take(coin: number, playerId: string) {
    if (!this.round.take(coin, playerId)) return;
    this.field.hide(coin);
    this.events.onTaken(coin);
    this.events.onCounts();
    if (!this.round.isOver) return;
    this.events.onOver();
    if (this.alone) this.scheduleNewRound();
  }

  /** A player left: their coins are back in the world. */
  giveBack(playerId: string) {
    for (const coin of this.round.giveBack(playerId)) {
      this.field.show(coin);
      this.claimed.delete(coin);
    }
    this.events.onCounts();
  }

  restart() {
    this.round.restart();
    this.claimed.clear();
    this.field.fill(this.round.coinCount);
    this.events.onCounts();
    this.events.onNewRound();
  }

  private scheduleNewRound() {
    setTimeout(() => this.restart(), NEW_ROUND_MS);
  }
}
