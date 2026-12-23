import { matchGuess, type GuessPlayer } from './match-guess';

export type SessionPlayer = GuessPlayer & { displayName: string };

export type GuessOutcome = {
  foundIds: ReadonlySet<number>;
  /** What the input should hold afterwards. */
  input: string;
  message: string;
  scrollToId: number | null;
};

/** What pressing Enter does. Blank input does nothing and returns null. */
export function submitGuess(
  text: string,
  players: SessionPlayer[],
  foundIds: ReadonlySet<number>,
): GuessOutcome | null {
  if (!text.trim()) {
    return null;
  }

  const result = matchGuess(text, players, foundIds);
  if (result.kind === 'ambiguous') {
    return { foundIds, input: text, message: 'Be more specific', scrollToId: null };
  }
  if (result.kind === 'not-found') {
    return { foundIds, input: text, message: 'No player by that name', scrollToId: null };
  }

  const { playerId } = result;
  const name = players.find((player) => player.playerId === playerId)?.displayName;
  if (result.kind === 'already-found') {
    return { foundIds, input: '', message: `Already found: ${name}`, scrollToId: playerId };
  }
  return {
    foundIds: new Set([...foundIds, playerId]),
    input: '',
    message: `Found: ${name}`,
    scrollToId: playerId,
  };
}

export function isComplete(foundIds: ReadonlySet<number>, players: SessionPlayer[]): boolean {
  return players.length > 0 && players.every((player) => foundIds.has(player.playerId));
}
