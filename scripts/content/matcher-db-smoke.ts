/**
 * Guess matcher against the shipped slice.
 * Usage: npm run content:matcher-db-smoke
 */
import { matchGuess, normalizeName } from '../../src/lineup/match-guess';
import { openContentDb } from './db';
import { getMatchLineups, listMatches } from './node-repository';
import { CONTENT_DB_PATH } from './paths';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const db = openContentDb(CONTENT_DB_PATH);
try {
  const starters = (matchId: number) => {
    const lineups = getMatchLineups(db, matchId);
    assert(lineups !== null, `match ${matchId} has lineups`);
    return [...lineups.home.players, ...lineups.away.players];
  };

  for (const match of listMatches(db)) {
    const players = starters(match.id);
    const owners = new Map<string, Set<number>>();
    for (const player of players) {
      for (const name of player.acceptedNames) {
        const key = normalizeName(name);
        owners.set(key, (owners.get(key) ?? new Set()).add(player.playerId));
      }
    }
    for (const player of players) {
      for (const name of player.acceptedNames) {
        const result = matchGuess(name, players, new Set());
        const shared = owners.get(normalizeName(name))!.size > 1;
        assert(
          shared
            ? result.kind === 'ambiguous'
            : result.kind === 'found' && result.playerId === player.playerId,
          `match ${match.id}: "${name}" got ${JSON.stringify(result)}`,
        );
      }
    }
  }

  const spursArsenal = starters(3);
  const gabriel = matchGuess('gabriel', spursArsenal, new Set());
  assert(
    gabriel.kind === 'found' &&
      spursArsenal.find((player) => player.playerId === gabriel.playerId)?.displayName ===
        'Gabriel Magalhães',
    'gabriel fills Gabriel Magalhães',
  );
  assert(
    matchGuess('pedro', starters(8), new Set()).kind === 'not-found',
    'a shared first name is not accepted',
  );
} finally {
  db.close();
}

console.log('content matcher db smoke passed');
