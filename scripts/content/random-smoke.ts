/**
 * Random picker + caption smoke.
 * Usage: npm run content:random-smoke
 */
import { formatMatchDate, formatSeasonLabel } from '../../src/content/format';
import { pickRandomMatch } from '../../src/content/random';
import { randomPoolCaption } from '../../src/content/random-caption';
import type { MatchSummary } from '../../src/content/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function match(id: number, home: string, away: string): MatchSummary {
  return {
    id,
    apiFootballId: 1000 + id,
    kickoffUtc: '2024-08-18T15:30:00+00:00',
    seasonYear: 2024,
    homeClubName: home,
    awayClubName: away,
    homeGoals: 0,
    awayGoals: 1,
  };
}

const arsenal = [match(3, 'Tottenham', 'Arsenal'), match(4, 'Manchester City', 'Arsenal')];
const all = [...arsenal, match(1, 'Chelsea', 'Manchester City')];

assert(formatSeasonLabel(2024) === '2024/25', 'season label');
assert(formatMatchDate('2024-08-18T15:30:00+00:00') === '2024-08-18', 'utc date');
assert(formatMatchDate(null) === 'Date TBC', 'missing date');

const fromFilter = pickRandomMatch(arsenal, all, () => 0);
assert(fromFilter?.id === 3, 'Random uses the filtered list when it has matches');

const fallback = pickRandomMatch([], all, () => 0);
assert(fallback?.id === 3, 'Random falls back to all imported matches');

assert(pickRandomMatch([], [], () => 0) === null, 'Random returns null when nothing is imported');

assert(
  randomPoolCaption({ hasFilter: false, filteredCount: 15, importedCount: 15 }) ===
    'Random from all 15 imported matches',
  'unfiltered caption',
);
assert(
  randomPoolCaption({ hasFilter: true, filteredCount: 4, importedCount: 15 }) ===
    'Random from the 4 matches shown',
  'filtered caption',
);
assert(
  randomPoolCaption({ hasFilter: true, filteredCount: 0, importedCount: 15 }) ===
    'No matches found. Random will pick from all 15 imported matches',
  'empty filter caption',
);

console.log('random smoke passed');
