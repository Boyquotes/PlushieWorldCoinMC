import type { WinnerSource } from '../../shared/CoinDrops.ts';
import { fill } from '../i18n/fill.ts';
import { language } from '../i18n/language.ts';

/** Who won the round. `nameOf`: a player's name, null if they left. */
export function announcement(round: WinnerSource, selfId: string, nameOf: (playerId: string) => string | null): string {
  const { playerIds, coins } = round.winners();
  const { messages, locales } = language;
  const count = coins.toLocaleString(locales);
  const nameOrGone = (id: string) => nameOf(id) ?? messages.gone;
  if (playerIds.length > 1) {
    const names = playerIds.map((id) => (id === selfId ? messages.you : nameOrGone(id)));
    return fill(messages.tie, { names: new Intl.ListFormat(locales).format(names), count });
  }
  if (playerIds[0] === selfId) return fill(messages.youWin, { count });
  return fill(messages.wins, { name: nameOrGone(playerIds[0]), count });
}
