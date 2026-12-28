/**
 * Personal bests unit tests. No database.
 * Usage: npm run content:bests-smoke
 */
import type { MatchSummary } from '../../src/content/types';
import {
  bestRunDetails,
  bestRunProgress,
  buildLineupRun,
  placeLine,
  type FinishedRound,
} from '../../src/lineup/personal-bests';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const match: MatchSummary = {
  id: 1,
  apiFootballId: 1208029,
  kickoffUtc: '2024-08-18T15:30:00+00:00',
  seasonYear: 2024,
  homeClubName: 'Chelsea',
  awayClubName: 'Manchester City',
  homeGoals: 0,
  awayGoals: 2,
};

function players(count: number): Set<number> {
  return new Set(Array.from({ length: count }, (_, index) => index + 1));
}

function round(overrides: Partial<FinishedRound> = {}): FinishedRound {
  return {
    mode: 'timed',
    match,
    foundIds: players(22),
    hintedIds: new Set(),
    end: 'complete',
    startedAt: 10_000,
    endedAt: 130_000,
    ...overrides,
  };
}

const finished = buildLineupRun(round());
assert(finished !== null, 'a finished Timed round is saved');
assert(finished.mode === 'timed', 'mode is timed');
assert(finished.matchApiFootballId === 1208029, 'stores the API-Football ID');
assert(finished.homeClubName === 'Chelsea', 'stores the home team');
assert(finished.awayClubName === 'Manchester City', 'stores the away team');
assert(finished.kickoffUtc === match.kickoffUtc, 'stores the match date');
assert(finished.score === 2520, `finished score includes the bonus, got ${finished.score}`);
assert(finished.durationMs === 120_000, 'duration is the elapsed time');
assert(finished.foundCount === 22, 'stores the found count');
assert(finished.hintsUsed === 0, 'no hints');
assert(finished.finishedAt === 130_000, 'finished time is the end time');

const gaveUp = buildLineupRun(
  round({ end: 'gave-up', foundIds: players(5), hintedIds: new Set([1, 9]) }),
);
assert(gaveUp !== null, 'a Give up round above 0 is saved');
assert(gaveUp.score === 450, `Give up keeps name points only, got ${gaveUp.score}`);
assert(gaveUp.foundCount === 5, 'Give up stores the found count');
assert(gaveUp.hintsUsed === 2, 'counts every hint taken');

assert(
  buildLineupRun(round({ end: 'gave-up', foundIds: new Set() })) === null,
  'a 0-point Timed round is not saved',
);
assert(buildLineupRun(round({ mode: 'unlimited' })) === null, 'Unlimited is not saved');

const backwards = buildLineupRun(round({ startedAt: 5_000, endedAt: 4_000 }));
assert(backwards?.durationMs === 0, 'duration is never negative');

assert(placeLine(1) === 'New personal best!', '#1 copy');
assert(placeLine(3) === '#3 in your top 10', '#3 copy');
assert(placeLine(10) === '#10 in your top 10', '#10 copy');
assert(placeLine(11) === null, 'outside the top 10 has no copy');
assert(placeLine(null) === null, 'no place has no copy');

assert(
  bestRunDetails({ id: 1, ...finished }) === '2024-08-18 · 2:00',
  'finished row details',
);
assert(
  bestRunDetails({ id: 2, ...gaveUp }) === '2024-08-18 · 2:00 · Gave up',
  'Give up row details',
);

assert(
  bestRunProgress({ id: 1, ...finished }) === '22/22 players · 0 hints',
  'finished row progress',
);
assert(
  bestRunProgress({ id: 2, ...gaveUp }) === '5/22 players · 2 hints',
  'Give up row progress',
);
assert(
  bestRunProgress({ id: 3, ...gaveUp, hintsUsed: 1 }) === '5/22 players · 1 hint',
  'one hint is singular',
);

console.log('content bests smoke passed');
