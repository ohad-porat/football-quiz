/**
 * Random picker + format smoke.
 * Usage: npm run content:random-smoke
 */
import {
  formatMatchTitle,
  formatPlayedDate,
  formatSeasonLabel,
  formatShortDate,
  shortDateParts,
} from '../../src/content/format';
import { pickRandomMatch } from '../../src/content/random';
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

assert(formatSeasonLabel(2024) === '2024/25', 'season label');
assert(formatShortDate('2024-08-18T15:30:00+00:00') === '18 Aug 2024', 'utc date');
assert(formatShortDate(null) === 'Date TBC', 'missing date');
const parts = shortDateParts('2024-08-18T15:30:00+00:00');
assert(parts?.day === '18 Aug' && parts.year === '2024', 'date split over two lines');
assert(shortDateParts(null) === null, 'no parts without a date');
assert(formatPlayedDate(new Date(2027, 0, 1, 23, 30).getTime()) === '1 Jan 2027', 'local played date');
assert(
  formatMatchTitle(match(3, 'Tottenham', 'Arsenal')).startsWith('Tottenham v Arsenal '),
  'score comes after the teams',
);
assert(
  formatMatchTitle({ ...match(3, 'Tottenham', 'Arsenal'), homeGoals: null }) ===
    'Tottenham v Arsenal',
  'no score when it is unknown',
);

assert(pickRandomMatch(arsenal, () => 0)?.id === 3, 'Random can pick the first match');
assert(pickRandomMatch(arsenal, () => 0.99)?.id === 4, 'Random can pick the last match');
assert(pickRandomMatch([], () => 0) === null, 'Random picks nothing from an empty list');

console.log('random smoke passed');
