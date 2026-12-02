import type { CoinRound } from '../../shared/CoinRound.ts';

/** Who won the round. `nameOf`: a player's name, null if they left. */
export function announcement(round: CoinRound, selfId: string, nameOf: (playerId: string) => string | null): string {
  const { playerIds, coins } = round.winners();
  const count = `${coins} coin${coins > 1 ? 's' : ''}`;
  if (playerIds.length > 1) {
    const names = playerIds.map((id) => (id === selfId ? 'you' : (nameOf(id) ?? 'a player who left')));
    return `It's a tie: ${joinNames(names)}, ${count} each!`;
  }
  if (playerIds[0] === selfId) return `You win with ${count}!`;
  return `${nameOf(playerIds[0]) ?? 'A player who left'} wins with ${count}!`;
}

function joinNames(names: string[]): string {
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
