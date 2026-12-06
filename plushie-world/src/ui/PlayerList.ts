import { language } from '../i18n/language.ts';
import { byId } from './dom.ts';

export interface PlayerEntry {
  id: string;
  name: string;
  coins: number;
  isSelf?: boolean;
}

export interface PlayerPage {
  /** 0-based current page index. */
  page: number;
  totalPages: number;
  /** 1-based rank of the first player on this page. */
  startRank: number;
  items: readonly PlayerEntry[];
}

export const PLAYER_PAGE_SIZE = 5;
export const PLAYER_ROTATE_MS = 4000;

/** Sorts players by coins descending, keeping the local player ahead on ties. */
export function sortPlayers(players: readonly PlayerEntry[]): PlayerEntry[] {
  return [...players].sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    if (Boolean(a.isSelf) !== Boolean(b.isSelf)) return a.isSelf ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

/** Returns one page of up to `pageSize` players, wrapping `page` continuously. */
export function paginatePlayers(
  players: readonly PlayerEntry[],
  page: number,
  pageSize = PLAYER_PAGE_SIZE
): PlayerPage {
  const sorted = sortPlayers(players);
  const size = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(sorted.length / size));
  const safePage = ((page % totalPages) + totalPages) % totalPages;
  const start = safePage * size;
  return {
    page: safePage,
    totalPages,
    startRank: start + 1,
    items: sorted.slice(start, start + size),
  };
}

/** Live player list paginated by 5, rotating continuously through pages when more than 5 players are present. */
export class PlayerList {
  private readonly root = byId('hud-players');
  private readonly count = byId('hud-players-count');
  private readonly pageLabel = byId('hud-players-page');
  private readonly list = byId('hud-players-list');

  private players: PlayerEntry[] = [];
  private page = 0;
  private timer: number | null = null;

  constructor() {
    language.follow(() => this.render());
  }

  setPlayers(players: readonly PlayerEntry[]) {
    this.players = sortPlayers(players);
    const totalPages = Math.max(1, Math.ceil(this.players.length / PLAYER_PAGE_SIZE));
    if (this.page >= totalPages) this.page = 0;
    this.syncRotation(totalPages);
    this.render();
  }

  private syncRotation(totalPages: number) {
    if (totalPages > 1) {
      if (this.timer === null) {
        this.timer = window.setInterval(() => {
          const pages = Math.max(1, Math.ceil(this.players.length / PLAYER_PAGE_SIZE));
          this.page = (this.page + 1) % pages;
          this.render();
        }, PLAYER_ROTATE_MS);
      }
    } else if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private render() {
    if (this.players.length === 0) {
      this.root.hidden = true;
      return;
    }
    this.root.hidden = false;
    const { locales } = language;
    const { page, totalPages, startRank, items } = paginatePlayers(this.players, this.page, PLAYER_PAGE_SIZE);
    this.count.textContent = `👥 ${this.players.length.toLocaleString(locales)}`;
    this.pageLabel.textContent = `${page + 1}/${totalPages}`;
    this.pageLabel.hidden = totalPages <= 1;

    const rows = items.map((entry, index) => {
      const li = document.createElement('li');
      li.className = entry.isSelf ? 'hud-player is-self' : 'hud-player';

      const rank = document.createElement('span');
      rank.className = 'hud-player-rank';
      rank.textContent = `${startRank + index}.`;

      const name = document.createElement('span');
      name.className = 'hud-player-name';
      name.textContent = entry.name;

      const score = document.createElement('span');
      score.className = 'hud-player-score';
      score.dir = 'ltr';
      const coin = document.createElement('span');
      coin.className = 'hud-coin';
      const num = document.createElement('span');
      num.textContent = entry.coins.toLocaleString(locales);
      score.append(coin, num);

      li.append(rank, name, score);
      return li;
    });

    this.list.replaceChildren(...rows);
  }
}
