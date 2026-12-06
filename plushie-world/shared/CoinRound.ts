/** How many coins there are to take in a round, unless chosen otherwise. */
export const DEFAULT_COIN_COUNT = 21;
/** Put in the menu when Debug is ticked: a round over quickly. */
export const DEBUG_COIN_COUNT = 2;
export const MAX_COIN_COUNT = 100;
/** Between the last coin taken and the next round. */
export const NEW_ROUND_MS = 15_000;

/** A number of coins that can be played: the nearest to the one asked for. */
export function normalizeCoinCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_COIN_COUNT;
  return Math.min(MAX_COIN_COUNT, Math.max(1, Math.round(value)));
}

/** One round of the coin hunt: who took each coin. The server and the game keep the same one. */
export class CoinRound {
  readonly coinCount: number;
  private readonly owners = new Map<number, string>();

  constructor(coinCount = DEFAULT_COIN_COUNT) {
    this.coinCount = coinCount;
  }

  /** Each coin taken and its owner. */
  get taken(): [coin: number, playerId: string][] {
    return [...this.owners];
  }

  get coinsLeft(): number {
    return this.coinCount - this.owners.size;
  }

  get isOver(): boolean {
    return this.coinsLeft === 0;
  }

  /** False if there is no such coin, or if someone already has it. */
  take(coin: number, playerId: string): boolean {
    const exists = Number.isInteger(coin) && coin >= 0 && coin < this.coinCount;
    if (!exists || this.owners.has(coin)) return false;
    this.owners.set(coin, playerId);
    return true;
  }

  isTaken(coin: number): boolean {
    return this.owners.has(coin);
  }

  countOf(playerId: string): number {
    return this.taken.filter(([, owner]) => owner === playerId).length;
  }

  /** A player left: their coins are to be taken again, unless the round is over. Returns these coins. */
  giveBack(playerId: string, roundOver = this.isOver): number[] {
    if (roundOver) return [];
    const coins = this.taken.filter(([, owner]) => owner === playerId).map(([coin]) => coin);
    for (const coin of coins) this.owners.delete(coin);
    return coins;
  }

  /** Those with the most coins: several if they have as many. */
  winners(): { playerIds: string[]; coins: number } {
    const counts = new Map<string, number>();
    for (const owner of this.owners.values()) counts.set(owner, (counts.get(owner) ?? 0) + 1);
    const coins = Math.max(0, ...counts.values());
    return { playerIds: [...counts.keys()].filter((id) => counts.get(id) === coins), coins };
  }

  restart() {
    this.owners.clear();
  }
}
