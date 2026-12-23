/**
 * Guess matcher smoke.
 * Usage: npm run content:matcher-smoke
 */
import { matchGuess, normalizeName, type GuessPlayer } from '../../src/lineup/match-guess';
import { openContentDb } from './db';
import { getMatchLineups, listMatches } from './node-repository';
import { CONTENT_DB_PATH } from './paths';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const PLAYERS: GuessPlayer[] = [
  { playerId: 1, acceptedNames: ['Saka', 'Bukayo Saka'] },
  { playerId: 2, acceptedNames: ['Salah', 'Mohamed Salah', 'Mo Salah'] },
  { playerId: 3, acceptedNames: ['Szoboszlai', 'Dominik Szoboszlai'] },
  { playerId: 4, acceptedNames: ['Ødegaard', 'Martin Ødegaard'] },
  { playerId: 5, acceptedNames: ['Højlund', 'Rasmus Højlund'] },
  { playerId: 6, acceptedNames: ['Gündoğan', 'İlkay Gündoğan'] },
  { playerId: 7, acceptedNames: ['Rodri'] },
  { playerId: 8, acceptedNames: ['Gabriel', 'Gabriel Magalhães', 'Magalhães'] },
  { playerId: 9, acceptedNames: ['Alexander-Arnold', 'Trent Alexander-Arnold', 'Trent'] },
  { playerId: 10, acceptedNames: ['Neville', 'Gary Neville'] },
  { playerId: 11, acceptedNames: ['Neville', 'Phil Neville'] },
  { playerId: 12, acceptedNames: ['Fernandes', 'Bruno Fernandes'] },
  { playerId: 13, acceptedNames: ['Fernández', 'Enzo Fernández'] },
  { playerId: 14, acceptedNames: ['O’Shea', 'John O’Shea'] },
];

function expectFound(guess: string, playerId: number): void {
  const result = matchGuess(guess, PLAYERS, new Set());
  assert(
    result.kind === 'found' && result.playerId === playerId,
    `"${guess}" should fill player ${playerId}, got ${JSON.stringify(result)}`,
  );
}

function expectKind(guess: string, kind: 'ambiguous' | 'not-found'): void {
  const result = matchGuess(guess, PLAYERS, new Set());
  assert(result.kind === kind, `"${guess}" should be ${kind}, got ${JSON.stringify(result)}`);
}

// Surname, full name, mononym, listed extra name.
expectFound('saka', 1);
expectFound('Bukayo Saka', 1);
expectFound('rodri', 7);
expectFound('trent', 9);
expectFound('mo salah', 2);

// Capitals, accents, unfoldable letters, punctuation.
expectFound('ODEGAARD', 4);
expectFound('hojlund', 5);
expectFound('ilkay gundogan', 6);
expectFound('alexander arnold', 9);
expectFound('alexanderarnold', 9);
expectFound('oshea', 14);

// Typo limits.
expectKind('sakka', 'not-found'); // 4 letters: exact only
expectFound('salha', 2); // 5 letters: one swap
expectFound('gabrel', 8); // 7 letters: one missing
expectKind('gabre', 'not-found'); // 7 letters: two missing
expectFound('gndogn', 6); // 8 letters: two missing
expectKind('gndog', 'not-found'); // 8 letters: three missing
expectFound('soboslai', 3); // 10 letters: two missing
expectKind('soboslaj', 'not-found'); // 10 letters: three mistakes

// First names alone and empty input.
expectKind('bukayo', 'not-found');
expectKind('mohamed', 'not-found');
expectKind('   ', 'not-found');

// Two players.
expectKind('neville', 'ambiguous');
expectKind('nevile', 'ambiguous');
expectFound('gary neville', 10);

// Exact beats typo; an equal typo is ambiguous.
expectFound('fernandes', 12);
expectFound('fernandez', 13);
expectKind('fernandex', 'ambiguous');

// Already found.
const repeat = matchGuess('saka', PLAYERS, new Set([1]));
assert(repeat.kind === 'already-found' && repeat.playerId === 1, 'repeat is already-found');
assert(
  matchGuess('neville', PLAYERS, new Set([10])).kind === 'ambiguous',
  'shared surname stays ambiguous after one is found',
);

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

console.log('content matcher smoke passed');
