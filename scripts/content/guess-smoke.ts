/**
 * Guess input unit tests. No database.
 * Usage: npm run content:guess-smoke
 */
import { isComplete, submitGuess, type SessionPlayer } from '../../src/lineup/guess-session';
import { scrollTargetFor } from '../../src/lineup/scroll-to-slot';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const PLAYERS: SessionPlayer[] = [
  { playerId: 1, displayName: 'Harry Maguire', acceptedNames: ['Maguire', 'Harry Maguire'] },
  { playerId: 2, displayName: 'Gary Neville', acceptedNames: ['Neville', 'Gary Neville'] },
  { playerId: 3, displayName: 'Phil Neville', acceptedNames: ['Neville', 'Phil Neville'] },
];

function expectOutcome(
  text: string,
  foundIds: number[],
  expected: { found: number[]; input: string; message: string; scrollToId: number | null },
): void {
  const outcome = submitGuess(text, PLAYERS, new Set(foundIds));
  assert(outcome, `"${text}" should have an outcome`);
  const actual = JSON.stringify({
    found: [...outcome.foundIds],
    input: outcome.input,
    message: outcome.message,
    scrollToId: outcome.scrollToId,
  });
  assert(actual === JSON.stringify(expected), `"${text}" gave ${actual}`);
}

// The four results.
expectOutcome('magiure', [], {
  found: [1],
  input: '',
  message: 'Found: Harry Maguire',
  scrollToId: 1,
});
expectOutcome('maguire', [1], {
  found: [1],
  input: '',
  message: 'Already found: Harry Maguire',
  scrollToId: 1,
});
expectOutcome('neville', [1], {
  found: [1],
  input: 'neville',
  message: 'Be more specific',
  scrollToId: null,
});
expectOutcome('xyz', [], {
  found: [],
  input: 'xyz',
  message: 'No player by that name',
  scrollToId: null,
});

// Blank input changes nothing.
assert(submitGuess('', PLAYERS, new Set()) === null, 'empty input does nothing');
assert(submitGuess('   ', PLAYERS, new Set()) === null, 'blank input does nothing');

// The twenty-second find completes the session.
const squad: SessionPlayer[] = Array.from({ length: 22 }, (_, i) => ({
  playerId: i + 1,
  displayName: `Player${i + 1}`,
  acceptedNames: [`Player${i + 1}`],
}));
let found: ReadonlySet<number> = new Set();
for (const player of squad) {
  assert(!isComplete(found, squad), `complete too early at ${found.size}`);
  found = submitGuess(player.displayName, squad, found)?.foundIds ?? found;
}
assert(found.size === 22 && isComplete(found, squad), 'all 22 found completes');
assert(!isComplete(new Set(), []), 'no players is not complete');

// Scrolling.
const view = { pitchTop: 200, pitchHeight: 500, viewHeight: 300, contentHeight: 1000 };

function expectScroll(slotY: number, scrollY: number, expected: number | null, label: string): void {
  const actual = scrollTargetFor({ ...view, slotY, scrollY });
  assert(actual === expected, `${label}: expected ${expected}, got ${actual}`);
}

expectScroll(0.5, 200, null, 'slot in view');
expectScroll(0.9, 0, 500, 'slot below');
expectScroll(0.1, 500, 100, 'slot above');
expectScroll(0.56, 200, 330, 'name cut off at the bottom');
assert(
  scrollTargetFor({ ...view, pitchTop: 0, slotY: 0.08, scrollY: 400 }) === 0,
  'never scrolls above the top',
);
assert(
  scrollTargetFor({ ...view, contentHeight: 750, slotY: 0.95, scrollY: 0 }) === 450,
  'never scrolls past the end',
);
assert(
  scrollTargetFor({ ...view, viewHeight: 0, slotY: 0.9, scrollY: 0 }) === null,
  'no scroll before layout is known',
);

console.log('content guess smoke passed');
