/**
 * Scoring and mode-parse unit tests. No database.
 * Usage: npm run content:score-smoke
 */
import { parseGameMode } from '../../src/lineup/game-mode';
import {
  formatElapsed,
  namePoints,
  roundScore,
  timeBonus,
} from '../../src/lineup/score';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function found(full: number, hinted: number): { hinted: boolean }[] {
  return [
    ...Array.from({ length: full }, () => ({ hinted: false })),
    ...Array.from({ length: hinted }, () => ({ hinted: true })),
  ];
}

assert(namePoints(false) === 100, 'full name is 100');
assert(namePoints(true) === 50, 'hinted name is 50');

assert(timeBonus(0) === 800, 'bonus at 0:00 is 800');
assert(timeBonus(999) === 800, 'bonus stays 800 through 999ms');
assert(timeBonus(1000) === 796, 'bonus at 1s is 796');
assert(timeBonus(120_000) === 320, 'bonus at 2:00 is 320');
assert(timeBonus(200_000) === 0, 'bonus at 3:20 is 0');
assert(timeBonus(360_000) === 0, 'bonus after 3:20 stays 0');

assert(
  roundScore({
    mode: 'unlimited',
    found: found(22, 0),
    completed: true,
    elapsedMs: 90_000,
  }) === 2200,
  'unlimited 22/22 no hints is 2200',
);
assert(
  roundScore({
    mode: 'unlimited',
    found: found(0, 22),
    completed: true,
    elapsedMs: 90_000,
  }) === 1100,
  'unlimited 22/22 all hinted is 1100',
);
assert(
  roundScore({
    mode: 'timed',
    found: found(22, 0),
    completed: true,
    elapsedMs: 120_000,
  }) === 2520,
  'timed 22/22 no hints at 2:00 is 2520',
);
assert(
  roundScore({
    mode: 'timed',
    found: found(18, 4),
    completed: true,
    elapsedMs: 120_000,
  }) === 2320,
  'timed 22/22 with 4 hints at 2:00 is 2320',
);
assert(
  roundScore({
    mode: 'timed',
    found: found(22, 0),
    completed: true,
    elapsedMs: 360_000,
  }) === 2200,
  'timed 22/22 at 6:00 is 2200',
);
assert(
  roundScore({
    mode: 'timed',
    found: found(10, 2),
    completed: false,
    elapsedMs: 120_000,
  }) === 1100,
  'give up keeps name points and skips the bonus',
);
assert(
  roundScore({
    mode: 'unlimited',
    found: found(10, 2),
    completed: false,
    elapsedMs: 120_000,
  }) === 1100,
  'unlimited never adds a bonus',
);
assert(
  roundScore({
    mode: 'timed',
    found: found(3, 0),
    completed: false,
    elapsedMs: 15_000,
  }) === 300,
  'live timed score is name points only',
);

assert(formatElapsed(0) === '0:00', 'format 0');
assert(formatElapsed(999) === '0:00', 'format under 1s');
assert(formatElapsed(65_000) === '1:05', 'format 1:05');
assert(formatElapsed(200_000) === '3:20', 'format 3:20');

assert(parseGameMode('timed') === 'timed', 'parse timed');
assert(parseGameMode('unlimited') === 'unlimited', 'parse unlimited');
assert(parseGameMode(['timed']) === 'timed', 'parse first array value');
assert(parseGameMode('nope') === null, 'unknown mode is null');
assert(parseGameMode(undefined) === null, 'missing mode is null');

console.log('content score smoke passed');
