import { Logger } from '@nestjs/common';

/** After a failure, the source is left alone this long. */
const RETRY_MS = 60_000;

/** A value kept in memory and renewed when asked for, once it is old: one request serves all those who ask. */
export class KeptValue<T> {
  private readonly logger = new Logger(KeptValue.name);
  /** The last value, without renewing it. */
  current: T | null = null;
  private nextRefresh = -Infinity;
  /** The refresh under way, shared by all those who wait for it. */
  private refreshing: Promise<void> | null = null;
  /** The last renewal failed: the value is older than it should be. */
  stale = false;

  constructor(
    private readonly name: string,
    private readonly maxAgeMs: number,
    private readonly load: () => Promise<T>
  ) {}

  /** The last value if it cannot be renewed; null if there never was one. */
  async get(): Promise<T | null> {
    if (Date.now() >= this.nextRefresh) {
      this.refreshing ??= this.refresh().finally(() => (this.refreshing = null));
      await this.refreshing;
    }
    return this.current;
  }

  /** Renews it before it is old, as long as that is needed (at most twice: one renewal may already have started without it). */
  async renew(isNeeded: () => boolean): Promise<T | null> {
    for (let i = 0; i < 2 && isNeeded() && !this.stale; i++) {
      this.refreshing ??= this.refresh().finally(() => (this.refreshing = null));
      await this.refreshing;
    }
    return this.current;
  }

  private async refresh() {
    try {
      this.current = await this.load();
      this.stale = false;
      this.nextRefresh = Date.now() + this.maxAgeMs;
    } catch (error) {
      this.logger.error(`${this.name} not renewed: ${(error as Error).message}`);
      this.stale = true;
      this.nextRefresh = Date.now() + RETRY_MS;
    }
  }
}
