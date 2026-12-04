import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { COINS, COIN_IDS } from '../coins/coins.js';
import { CONFIG, type Config } from '../config/config.js';

const STREAM = 'wss://pro-stream.coinmarketcap.com/v1';
const CHANNEL = 'market@crypto_latest_price';
/** What each message costs, as CoinMarketCap counts it. */
export const CREDITS_PER_MESSAGE = 0.025;
/** In the plan's STREAMED_COINS: all the boxes' coins. */
const ALL_COINS = 'ALL';
/** The stream closes when nobody asked for a price during this time: the game asks every few seconds while one plays. */
const IDLE_MS = 2 * 60_000;
/** After a failure or a cut, before trying again. */
const RETRY_MS = 15_000;
/** A price received longer ago than this is no longer the stream's: the REST one is used. */
const FRESH_MS = 30_000;

/** A price as the stream gives it. */
export interface StreamedPrice {
  usd: number;
  /** Percent; null if it is not known. */
  change24h: number | null;
  /** When CoinMarketCap computed it, in milliseconds since 1970. */
  time: number;
}

/** What opens a WebSocket: the platform's, unless a test plays it. */
export const sockets = { open: (url: string): WebSocket => new WebSocket(url) };

/**
 * Prices pushed by CoinMarketCap's WebSocket, for the coins of the plan's STREAMED_COINS: every 5 seconds or so for the
 * 500 best ranked, at 0.025 credit each. Open only while somebody plays.
 */
@Injectable()
export class PriceStream implements OnModuleDestroy {
  /** CoinMarketCap ids. */
  readonly coinIds: readonly number[];
  private readonly logger = new Logger(PriceStream.name);
  private readonly prices = new Map<number, StreamedPrice>();
  private socket: WebSocket | null = null;
  private lastWanted = -Infinity;
  private nextTry = -Infinity;
  private idleTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly coinMarketCap: CoinMarketCapClient,
    @Inject(CONFIG) private readonly config: Config
  ) {
    const symbols = config.plan.streamedCoins;
    this.coinIds = symbols.includes(ALL_COINS) ? COIN_IDS : symbols.map((symbol) => COINS[symbol]).filter(Boolean);
    const unknown = symbols.filter((symbol) => symbol !== ALL_COINS && !COINS[symbol]);
    if (unknown.length > 0) this.logger.warn(`Not boxes' coins, so not streamed: ${unknown.join(', ')}.`);
  }

  /** Its last price if it is streamed and fresh; asking keeps the stream open, or opens it. */
  latest(coinId: number): StreamedPrice | null {
    if (!this.coinIds.includes(coinId)) return null;
    this.lastWanted = Date.now();
    this.open();
    const price = this.prices.get(coinId);
    return price && Date.now() - price.time < FRESH_MS ? price : null;
  }

  onModuleDestroy() {
    this.close();
  }

  private open() {
    if (this.socket || Date.now() < this.nextTry) return;
    this.nextTry = Date.now() + RETRY_MS;
    try {
      this.coinMarketCap.budget.requireCredits();
      const url = new URL(STREAM);
      url.searchParams.set('CMC_PRO_API_KEY', this.config.apiKey);
      const socket = sockets.open(url.toString());
      this.socket = socket;
      socket.onopen = () => {
        const subscribe = { id: 1, method: 'subscribe', channel: CHANNEL, params: { crypto_ids: this.coinIds } };
        socket.send(JSON.stringify(subscribe));
      };
      socket.onmessage = ({ data }) => this.receive(String(data));
      socket.onclose = () => {
        if (this.socket === socket) this.socket = null;
      };
      socket.onerror = () => this.logger.warn('The price stream failed: the REST prices are used meanwhile.');
      this.idleTimer ??= setInterval(() => this.closeIfIdle(), IDLE_MS / 4);
      this.idleTimer.unref();
    } catch (error) {
      this.logger.warn(`The price stream is not open: ${(error as Error).message}`);
    }
  }

  private receive(text: string) {
    let message: { type?: string; channel?: string; data?: { cid?: unknown; p?: unknown; p24h?: unknown }; ts?: unknown };
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (message.type !== 'data' || message.channel !== CHANNEL) {
      if (message.type === 'error') this.logger.warn(`The price stream says: ${text.slice(0, 200)}`);
      return;
    }
    this.coinMarketCap.budget.spendCredits(CREDITS_PER_MESSAGE);
    const { cid, p, p24h } = message.data ?? {};
    const time = Number(message.ts);
    if (typeof cid !== 'number' || typeof p !== 'number' || !Number.isFinite(time)) return;
    this.prices.set(cid, { usd: p, change24h: typeof p24h === 'number' ? p24h : null, time });
  }

  private closeIfIdle() {
    if (Date.now() - this.lastWanted >= IDLE_MS) this.close();
  }

  private close() {
    if (this.idleTimer) clearInterval(this.idleTimer);
    this.idleTimer = null;
    const { socket } = this;
    this.socket = null;
    socket?.close();
  }
}
